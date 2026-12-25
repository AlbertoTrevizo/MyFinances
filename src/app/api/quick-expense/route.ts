import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import t from "@/i18n/dictionaries/es";
import { canWrite } from "@/lib/book-rules";
import { formatCents, pesosToCents } from "@/lib/currency";
import { currentDateKey, inputValueToDate } from "@/lib/date";
import { EXPENSE_TYPES } from "@/lib/expense-type";
import { validate } from "@/lib/expense-validation";
import { logEvent } from "@/lib/log";
import { prisma } from "@/lib/prisma";
import { bearerKey, fingerprint, quickFields } from "@/lib/quick-expense";
import { hashToken } from "@/lib/session";

export const runtime = "nodejs";
const copy = t.quickExpense;

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function failure(message: string, status = 400) {
  return json({ ok: false, message }, status);
}

async function authenticate(request: Request) {
  const token = bearerKey(request.headers.get("authorization"));
  if (!token) return null;
  const tokenHash = hashToken(token);
  const key = await prisma.quickAddKey.findUnique({
    where: { tokenHash },
    select: {
      id: true, userId: true, bookId: true,
      user: { select: { emailVerifiedAt: true, profileIncomplete: true } },
      book: { select: { ownerId: true } },
    },
  });
  if (!key?.user.emailVerifiedAt || key.user.profileIncomplete) return null;
  const { id, userId, bookId } = key;
  const access = key.book.ownerId === userId ? "owner" : (await prisma.bookMember.findUnique({
    where: { bookId_userId: { bookId, userId } }, select: { role: true },
  }))?.role;
  if (!access || !canWrite(access)) return null;
  const where = { id, tokenHash };
  const { count } = await prisma.quickAddKey.updateMany({ where, data: { lastUsedAt: new Date() } });
  if (!count) return null;
  logEvent("quick_add_key_used", { userId });
  return { where, bookId, userId };
}

export async function GET(request: Request) {
  const key = await authenticate(request);
  if (!key) return failure(copy.unauthorized, 401);
  const { bookId } = key;
  const select = { id: true, name: true };
  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({ where: { bookId }, select }),
    prisma.category.findMany({ where: { bookId }, select }),
  ]);
  if (!accounts.length) return failure(t.expenses.needsAccount);
  const byName = ({ name, id }: { name: string; id: string }) => [name, id];
  const categoryIds = Object.fromEntries(categories.map(byName));
  const empty = t.expenses.noCategory;
  // A real category can share the shortcut's reserved label.
  if (Object.hasOwn(categoryIds, empty)) {
    let suffix = 2;
    while (Object.hasOwn(categoryIds, `${empty} (${suffix})`)) suffix++;
    categoryIds[`${empty} (${suffix})`] = categoryIds[empty];
  }
  categoryIds[empty] = "";
  return json({
    ok: true,
    accounts: Object.fromEntries(accounts.map(byName)),
    types: Object.fromEntries(EXPENSE_TYPES.map((type) => [t.expenseTypes[type], type])),
    categories: categoryIds,
  });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return failure(copy.invalidBody);
  const bytes = new Uint8Array(10240);
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > bytes.length) {
        await reader.cancel();
        return failure(copy.invalidBody, 413);
      }
      bytes.set(value, size);
      size += value.length;
    }
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
    return quickFields(body, currentDateKey());
  } catch {
    return failure(copy.invalidBody);
  }
}

export async function POST(request: Request) {
  const key = await authenticate(request);
  if (!key) return failure(copy.unauthorized, 401);
  const fields = await readBody(request);
  if (fields instanceof Response) return fields;
  const error = validate(fields, t);
  if (error) return failure(error);

  const { bookId, where, userId } = key;
  const { description, accountId, type } = fields;
  const categoryId = fields.categoryId || null;
  const [account, category] = await Promise.all([
    prisma.account.findUnique({ where: { id_bookId: { id: accountId, bookId } }, select: { name: true } }),
    categoryId && prisma.category.findUnique({ where: { id_bookId: { id: categoryId, bookId } }, select: { id: true } }),
  ]);
  if (!account || (categoryId && !category)) return failure(t.expenses.errors.invalidReference);

  const amountCents = pesosToCents(fields.amount)!;
  const expense = { description, accountId, categoryId, type, amountCents, date: inputValueToDate(fields.date)! };
  const lastExpenseHash = fingerprint(expense);
  try {
    const result = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.quickAddKey.updateMany({
        where: {
          ...where,
          OR: [
            { lastExpenseHash: null },
            { lastExpenseHash: { not: lastExpenseHash } },
            { lastExpenseAt: { lte: new Date(now.getTime() - 60_000) } },
          ],
        },
        data: { lastExpenseHash, lastExpenseAt: now },
      });
      if (!count) {
        const current = await tx.quickAddKey.findUnique({ where, select: { id: true } });
        return current ? "duplicate" : "revoked";
      }
      await tx.expense.create({ data: { ...expense, bookId, excludeFromTotals: false, msiGroupId: null } });
      return "saved";
    });
    if (result === "revoked") return failure(copy.unauthorized, 401);
    if (result === "duplicate") return json({ ok: true, message: copy.duplicate });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      return failure(t.expenses.errors.invalidReference);
    }
    throw error;
  }
  logEvent("quick_expense_created", { userId });
  revalidatePath("/expenses");
  revalidatePath("/");
  return json({ ok: true, message: copy.saved(description, formatCents(amountCents), account.name) });
}
