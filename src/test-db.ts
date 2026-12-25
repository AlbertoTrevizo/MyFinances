import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import type { BookRole, Prisma } from "@prisma/client";
import { checkTestUrl } from "../scripts/test-url.mjs";

checkTestUrl(process.env.DATABASE_URL);
checkTestUrl(process.env.DIRECT_URL);
globalThis.fetch = async () => { throw new Error("Unexpected network request"); };

// Each file runs in its own process. Install Next boundaries before loading any app module.
const load = createRequire(__filename);
export const cookies = new Map<string, string>();
const store = {
  get: (key: string) => cookies.has(key) ? { value: cookies.get(key) } : undefined,
  set: (key: string, value: string) => cookies.set(key, value),
  delete: (key: string) => cookies.delete(key),
};
for (const [id, exports] of Object.entries({
  "next/headers": { cookies: async () => store, headers: async () => new Headers() },
  "next/navigation": {
    redirect(path: string) { throw new Error("redirect:" + path); },
    notFound() { throw new Error("404"); },
  },
  "next/cache": { revalidatePath() {} },
  "next/server": { NextResponse: Response, after: (fn: () => void) => fn() },
})) {
  const path = load.resolve(id);
  load.cache[path] = Object.assign(new Module(path), { exports, loaded: true });
}

export const { prisma: db }: typeof import("./lib/prisma") = load("./lib/prisma");
export const session: typeof import("./lib/session") = load("./lib/session");

export function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

export function redirect(action: Promise<unknown>, path: string, rule: string) {
  return assert.rejects(action, { message: "redirect:" + path }, rule);
}

export async function run(...cases: (() => Promise<void>)[]) {
  try {
    for (const test of cases) {
      cookies.clear();
      await db.$transaction([db.book.deleteMany(), db.user.deleteMany(), db.emailSend.deleteMany()]);
      await test();
      console.log(test.name, "ok");
    }
  } finally {
    await db.$disconnect();
  }
}

export const user = (data: Partial<Prisma.UserCreateInput> = {}) =>
  db.user.create({ data: { email: crypto.randomUUID() + "@example.com", emailVerifiedAt: new Date(), ...data } });
export const book = (ownerId: string) => db.book.create({ data: { ownerId, name: "Home" } });
export const member = (bookId: string, userId: string, role: BookRole) =>
  db.bookMember.create({ data: { bookId, userId, role } });
export const account = (bookId: string, name = "Card") =>
  db.account.create({ data: { bookId, name, type: "Credit", cutoffDay: 15 } });
export const category = (bookId: string, name = "Food") =>
  db.category.create({ data: { bookId, name } });
export async function home() {
  const owner = await user();
  const { id: bookId } = await book(owner.id);
  await session.createSession(owner.id);
  await session.requireBookWriter();
  return bookId;
}
export function expense(bookId: string, accountId: string, categoryId: string | null = null) {
  return db.expense.create({ data: { bookId, accountId, categoryId, description: "Lunch",
    amountCents: 500, type: "needs", date: new Date("2026-01-01") } });
}

export function snapshot() {
  const orderBy = { id: "asc" } as const;
  return Promise.all([
    db.user.findMany({ orderBy }), db.session.findMany({ orderBy }), db.userToken.findMany({ orderBy }),
    db.book.findMany({ orderBy }), db.bookMember.findMany({ orderBy }), db.bookInvitation.findMany({ orderBy }),
    db.account.findMany({ orderBy }), db.category.findMany({ orderBy }), db.expense.findMany({ orderBy }),
    db.budget.findMany({ orderBy }), db.categoryBudget.findMany({ orderBy }),
    db.quickAddKey.findMany({ orderBy }), db.emailSend.findMany({ orderBy }),
  ]);
}

// The real mailer prints development messages when the API key is empty.
export async function mailToken(action: () => Promise<unknown>, path: string, rule: string) {
  const log = console.log;
  let token: string | undefined;
  console.log = (line: string) => {
    if (line.includes(path + "?token=")) token = line.match(/token=([a-f0-9]{64})/)?.[1];
  };
  try {
    await action();
    assert.ok(token, rule);
    return token;
  } finally {
    console.log = log;
  }
}
