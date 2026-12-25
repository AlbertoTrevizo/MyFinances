// Run: node --import tsx src/app/api/quick-expense/route.check.ts
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import ts from "typescript";
import { Prisma, type QuickAddKey } from "@prisma/client";
import es from "@/i18n/dictionaries/es";
import * as rules from "@/lib/book-rules";
import * as currency from "@/lib/currency";
import * as dates from "@/lib/date";
import * as types from "@/lib/expense-type";
import * as validation from "@/lib/expense-validation";
import * as quick from "@/lib/quick-expense";
import type * as Actions from "../../shortcut/actions";
import type * as Route from "./route";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const user = { id: "user", emailVerifiedAt: new Date() as Date | null, profileIncomplete: false };
const book = { id: "home", ownerId: user.id };
let role: string | null = null;
let key: QuickAddKey | null = null;
let failCreate = false;
let revokeBeforeClaim = false;
const expenses: Prisma.ExpenseUncheckedCreateInput[] = [];
const paths: string[] = [];
const events: string[] = [];
const accounts = [{ name: "__proto__", id: "a" }];
const categories = [{ name: "constructor", id: "c" }];
function choices(rows: typeof accounts) {
  return {
    findMany({ where }: { where: { bookId: string } }) {
      assert.deepEqual(where, { bookId: "home" });
      return rows;
    },
    findUnique({ where }: { where: { id: string } | { id_bookId: { id: string; bookId: string } } }) {
      if ("id" in where) return rows.find((row) => row.id === where.id) ?? { id: "foreign", name: "Other book" };
      const { id, bookId } = where.id_bookId;
      assert.equal(bookId, "home");
      return rows.find((row) => row.id === id) ?? null;
    },
  };
}

type Identity = { id?: string; tokenHash: string };
function matches(row: QuickAddKey | null, where: Identity) {
  return row && row.tokenHash === where.tokenHash && (!where.id || row.id === where.id);
}

type Claim = {
  where: Identity & { OR: Array<{ lastExpenseHash?: null | { not: string }; lastExpenseAt?: { lte: Date } }> };
  data: Pick<QuickAddKey, "lastExpenseHash" | "lastExpenseAt">;
};
function transaction(row: QuickAddKey | null) {
  const pending: Prisma.ExpenseUncheckedCreateInput[] = [];
  return {
    quickAddKey: {
      updateMany({ where, data }: Claim) {
        assert.equal(where.id, "key");
        if (!row || !matches(row, where)) return { count: 0 };
        const eligible = where.OR.some(({ lastExpenseHash, lastExpenseAt }) =>
          lastExpenseAt ? row.lastExpenseAt && row.lastExpenseAt <= lastExpenseAt.lte
            : lastExpenseHash ? row.lastExpenseHash !== lastExpenseHash.not : row.lastExpenseHash === null);
        if (eligible) Object.assign(row, data);
        return { count: eligible ? 1 : 0 };
      },
      findUnique: ({ where }: { where: Identity }) => matches(row, where) ? row : null,
    },
    expense: {
      create({ data }: { data: Prisma.ExpenseUncheckedCreateInput }) {
        if (failCreate) throw new Prisma.PrismaClientKnownRequestError("foreign key", { code: "P2003", clientVersion: "test" });
        pending.push(data);
      },
    },
    commit() {
      key = row;
      expenses.push(...pending);
    },
  };
}

let queue = Promise.resolve();
const prisma = {
  account: choices(accounts),
  category: choices(categories),
  bookMember: {
    findUnique({ where }: { where: unknown }) {
      assert.deepEqual(where, { bookId_userId: { bookId: book.id, userId: user.id } });
      return role ? { role } : null;
    },
  },
  quickAddKey: {
    upsert({ where, create, update }: { where: unknown; create: Pick<QuickAddKey, "bookId" | "userId" | "tokenHash">; update: Partial<QuickAddKey> }) {
      assert.deepEqual(where, { userId: user.id });
      key = key ? { ...key, ...update } : {
        id: "key", createdAt: new Date(), lastExpenseHash: null, lastExpenseAt: null, lastUsedAt: null, ...create,
      };
    },
    deleteMany({ where }: { where: { userId: string } }) {
      assert.deepEqual(where, { userId: user.id });
      if (key?.userId === where.userId) key = null;
    },
    findUnique({ where }: { where: Identity }) {
      return matches(key, where) ? { ...key, user, book } : null;
    },
    updateMany(args: { where: Identity; data: { lastUsedAt: Date } } | Claim) {
      if ("OR" in args.where) return transaction(key).quickAddKey.updateMany(args as Claim);
      if (!key || !matches(key, args.where)) return { count: 0 };
      Object.assign(key, args.data);
      return { count: 1 };
    },
  },
  $transaction(run: (tx: ReturnType<typeof transaction>) => Promise<unknown>) {
    // Serialize competing claims and publish staged changes only on commit.
    const result = queue.then(async () => {
      if (revokeBeforeClaim) key = null;
      const tx = transaction(structuredClone(key));
      const value = await run(tx);
      tx.commit();
      return value;
    });
    queue = result.then(() => {}, () => {});
    return result;
  },
};

const modules: Record<string, unknown> = {
  "@prisma/client": { Prisma },
  "node:crypto": { randomBytes },
  "next/cache": { revalidatePath: (path: string) => paths.push(path) },
  "@/i18n/dictionaries/es": { default: es },
  "@/lib/book-rules": rules,
  "@/lib/currency": currency,
  "@/lib/date": dates,
  "@/lib/expense-type": types,
  "@/lib/expense-validation": validation,
  "@/lib/quick-expense": quick,
  "@/lib/prisma": { prisma },
  "@/lib/log": { logEvent(event: string, data: unknown) {
    assert.deepEqual(data, { userId: user.id });
    events.push(event);
  } },
  "@/lib/session": {
    hashToken, requireUser: async () => user,
    requireBookWriter: async () => {
      if (book.ownerId !== user.id && role !== "editor") throw new Error("read only");
      return { user, book };
    },
  },
};

function load<T>(file: string) {
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {} as T;
  runInThisContext(`(function(exports, require) { ${compiled}\n})`)(exports, (id: string) => {
    assert.ok(id in modules, `unexpected import: ${id}`);
    return modules[id];
  });
  return exports;
}

const actions = load<typeof Actions>("src/app/shortcut/actions.ts");
const route = load<typeof Route>("src/app/api/quick-expense/route.ts");
const body = { description: "Café", amount: "45.00", type: "needs", accountId: "a", categoryId: "c" };
const denied = { ok: false, message: es.quickExpense.unauthorized };
const duplicate = { ok: true, message: es.quickExpense.duplicate };
const saved = { ok: true, message: "Guardado: Café, $45.00 en __proto__" };
let token = "";

async function call(method: "POST" | "GET", status: number, data: unknown = body, authorization = "Bearer " + token) {
  const response = await route[method](new Request("https://example.com/api/quick-expense", {
    method, headers: authorization ? { authorization } : {},
    body: method === "GET" ? undefined : typeof data === "string" ? data : JSON.stringify(data),
  }));
  assert.equal(response.status, status);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const text = await response.text();
  assert.ok(!text.includes(token) && !text.includes(hashToken(token)));
  return JSON.parse(text);
}

async function check() {
  token = await actions.createKey();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(key!.tokenHash, hashToken(token));
  assert.equal(key!.userId, user.id);
  assert.equal(key!.bookId, book.id);
  assert.ok(!JSON.stringify(key).includes(token));
  for (const method of ["GET", "POST"] as const) {
    for (const header of ["", "Basic " + token, "Bearer bad", "Bearer " + "b".repeat(64)]) {
      assert.deepEqual(await call(method, 401, body, header), denied);
    }
    book.ownerId = "another";
    for (role of ["viewer", null]) assert.deepEqual(await call(method, 401), denied);
    role = "editor";
    user.emailVerifiedAt = null;
    assert.deepEqual(await call(method, 401), denied);
    user.emailVerifiedAt = new Date();
    user.profileIncomplete = true;
    assert.deepEqual(await call(method, 401), denied);
    user.profileIncomplete = false;
  }
  assert.equal(key?.lastUsedAt ?? null, null);
  assert.equal(expenses.length, 0);
  const lists = await call("GET", 200);
  assert.deepEqual(lists, {
    ok: true, accounts: { ["__proto__"]: "a" }, categories: { constructor: "c", "Sin categoría": "" },
    types: Object.fromEntries(types.EXPENSE_TYPES.map((type) => [es.expenseTypes[type], type])),
  });
  assert.ok(key!.lastUsedAt instanceof Date);
  categories.push({ name: "Sin categoría", id: "real" }, { name: "Sin categoría (2)", id: "second" });
  assert.deepEqual((await call("GET", 200)).categories, {
    ...lists.categories, "Sin categoría (2)": "second", "Sin categoría (3)": "real",
  });
  categories.splice(1);
  const account = accounts.pop()!;
  assert.deepEqual(await call("GET", 400), { ok: false, message: es.expenses.needsAccount });
  accounts.push(account);
  await call("POST", 400, "{");
  await call("POST", 413, JSON.stringify({ ...body, extra: "é".repeat(6000) }));
  for (const amount of [0, -1, "1.", ".5", "1.234", "21474836.48", "x", ["1"]]) {
    assert.equal((await call("POST", 400, { ...body, amount })).message, es.expenses.errors.invalidAmount);
  }
  for (const foreign of [{ accountId: "foreign" }, { categoryId: "foreign" }]) {
    assert.equal((await call("POST", 400, { ...body, ...foreign })).message, es.expenses.errors.invalidReference);
  }
  assert.equal(expenses.length, 0);
  paths.length = 0;
  const forged = { ...body, bookId: "foreign", date: "1999-12-01", msi: "on", msiMonths: "12" };
  const today = dates.currentDateKey();
  const results = await Promise.all([call("POST", 200, forged), call("POST", 200, forged)]);
  assert.deepEqual(results, [saved, duplicate]);
  assert.deepEqual(expenses, [{
    bookId: "home", amountCents: 4500, description: "Café", date: dates.inputValueToDate(today),
    accountId: "a", type: "needs", categoryId: "c", excludeFromTotals: false, msiGroupId: null,
  }]);
  assert.deepEqual(paths, ["/expenses", "/"]);
  book.ownerId = user.id;
  role = null;
  assert.deepEqual(await call("GET", 200), lists);
  key!.lastExpenseAt = new Date(Date.now() - 59_000);
  assert.deepEqual(await call("POST", 200, { ...body, amount: 45 }), duplicate);
  assert.equal(expenses.length, 1);
  key!.lastExpenseAt = new Date(Date.now() - 60_001);
  assert.deepEqual(await call("POST", 200), saved);
  const different = { ...body, categoryId: "" };
  failCreate = true;
  assert.equal((await call("POST", 400, different)).message, es.expenses.errors.invalidReference);
  failCreate = false;
  assert.deepEqual(await call("POST", 200, different), saved);
  assert.equal(expenses.length, 3);
  assert.equal(expenses[2].categoryId, null);
  assert.deepEqual(await call("POST", 200), saved);
  const old = token;
  book.id = "new-book";
  key!.createdAt = new Date(0);
  token = await actions.createKey();
  assert.notEqual(token, old);
  assert.equal(key!.bookId, "new-book");
  book.id = "home";
  assert.ok(key!.createdAt.getTime() > 0);
  assert.equal(key!.lastExpenseHash, null);
  assert.equal(key!.lastExpenseAt, null);
  assert.deepEqual(key!.lastUsedAt, null);
  assert.deepEqual(await call("POST", 401, body, "Bearer " + old), denied);
  token = await actions.createKey();
  assert.deepEqual(await call("POST", 200), saved);
  book.ownerId = "another";
  role = "viewer";
  await assert.rejects(actions.createKey(), /read only/);
  user.id = "other";
  await actions.deleteKey();
  assert.equal(key!.tokenHash, hashToken(token));
  user.id = "user";
  await actions.deleteKey();
  assert.equal(key, null);
  role = "editor";
  assert.deepEqual(await call("GET", 401), denied);
  token = await actions.createKey();
  revokeBeforeClaim = true;
  assert.deepEqual(await call("POST", 401), denied);
  assert.equal(expenses.length, 5);
  assert.equal(events.filter((event) => event === "quick_expense_created").length, 5);
  console.log("quick expense route and shortcut actions ok");
}
void check();
