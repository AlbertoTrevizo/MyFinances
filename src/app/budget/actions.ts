"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireBookWriter } from "@/lib/session";
import { pesosToCentsOrZero } from "@/lib/currency";
import { EXPENSE_TYPES } from "@/lib/expense-type";
import { getTranslations } from "@/i18n/get-locale";

export type ActionState = { error?: string; values?: Record<string, string> } | undefined;

export async function saveBudgets(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { book } = await requireBookWriter();
  const { t } = await getTranslations();

  const values = {
    needs: String(formData.get("needs") ?? ""),
    wants: String(formData.get("wants") ?? ""),
    savings: String(formData.get("savings") ?? ""),
  };
  const amounts: Record<(typeof EXPENSE_TYPES)[number], number> = {} as never;
  for (const type of EXPENSE_TYPES) {
    const raw = String(formData.get(type) ?? "").trim();
    const cents = pesosToCentsOrZero(raw);
    if (cents === null) return { error: t.budget.errors.invalidAmount, values };
    amounts[type] = cents;
  }

  await prisma.$transaction(
    EXPENSE_TYPES.map((type) =>
      prisma.budget.upsert({
        where: { bookId_type: { bookId: book.id, type } },
        update: { amountCents: amounts[type] },
        create: { bookId: book.id, type, amountCents: amounts[type] },
      }),
    ),
  );

  revalidatePath("/budget");
  revalidatePath("/");
  redirect("/budget");
}

export async function addCategoryBudget(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { book } = await requireBookWriter();
  const { t } = await getTranslations();
  const categoryId = String(formData.get("categoryId") ?? "").trim();
  const raw = String(formData.get("amount") ?? "").trim();

  const values = { categoryId, amount: raw };

  if (!categoryId) return { error: t.budget.errors.categoryRequired, values };
  const category = await prisma.category.findUnique({ where: { id_bookId: { id: categoryId, bookId: book.id } } });
  if (!category) return { error: t.budget.errors.categoryRequired, values };
  const cents = pesosToCentsOrZero(raw);
  if (cents === null) return { error: t.budget.errors.invalidAmount, values };

  try {
    // book-scope: categoryId was checked against the active book above.
    await prisma.categoryBudget.create({ data: { categoryId, amountCents: cents } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return { error: t.budget.errors.categoryAlreadyBudgeted, values };
      if (error.code === "P2003") return { error: t.budget.errors.categoryRequired, values };
    }
    throw error;
  }

  revalidatePath("/budget");
  revalidatePath("/");
  redirect("/budget");
}

export async function updateCategoryBudget(
  categoryId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { book } = await requireBookWriter();
  const { t } = await getTranslations();
  const raw = String(formData.get("amount") ?? "").trim();
  const values = { amount: raw };
  const category = await prisma.category.findUnique({ where: { id_bookId: { id: categoryId, bookId: book.id } } });
  if (!category) return { error: t.budget.errors.categoryRequired, values };
  const cents = pesosToCentsOrZero(raw);
  if (cents === null) return { error: t.budget.errors.invalidAmount, values };

  const result = await prisma.categoryBudget.updateMany({
    where: { categoryId, category: { bookId: book.id } },
    data: { amountCents: cents },
  });
  if (!result.count) notFound();

  revalidatePath("/budget");
  revalidatePath("/");
  redirect("/budget");
}

export async function deleteCategoryBudget(categoryId: string): Promise<void> {
  const { book } = await requireBookWriter();
  const category = await prisma.category.findUnique({ where: { id_bookId: { id: categoryId, bookId: book.id } } });
  if (!category) notFound();
  const result = await prisma.categoryBudget.deleteMany({ where: { categoryId, category: { bookId: book.id } } });
  if (!result.count) notFound();
  revalidatePath("/budget");
  revalidatePath("/");
}
