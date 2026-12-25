import assert from "node:assert/strict";
import { account, book, category, db, expense, form, home, run, user } from "@/test-db";
import { createExpense, deleteExpense, updateExpenseField, updateExpenseModal } from "./actions";

const fields = { amount: "1,000.00", date: "2026-12-20", description: "Desk", type: "needs" };

async function ordinary() {
  const bookId = await home();
  const accountId = (await account(bookId)).id;
  const categoryId = (await category(bookId)).id;
  const input = { ...fields, accountId, categoryId };
  await createExpense(undefined, form(input));
  const rows = () => db.expense.findMany({ where: { bookId } });
  const [row] = await rows();
  assert.ok(row, "GAS-6 create");
  assert.deepEqual(await rows(), [{ ...row, bookId, accountId, categoryId, amountCents: 100000,
    description: "Desk", type: "needs", date: new Date(fields.date), notes: null,
    msiGroupId: null, excludeFromTotals: false }], "GAS-3 GAS-6 normal expense");

  const modal = { ...fields, accountId: (await account(bookId, "Cash")).id, categoryId: "",
    notes: "Office", description: "Chair", type: "wants", date: "2026-02-10", amount: "10.25" };
  await updateExpenseModal(row.id, undefined, form(modal));
  const expected = { ...row, accountId: modal.accountId, categoryId: null as string | null,
    notes: "Office", description: "Chair", type: "wants", date: new Date(modal.date), amountCents: 1025 };
  assert.deepEqual(await rows(), [expected], "GAS-25 modal");
  for (const [field, raw, change] of [
    ["description", " Table ", { description: "Table" }], ["amount", "30.01", { amountCents: 3001 }],
    ["date", fields.date, { date: new Date(fields.date) }], ["type", "savings", { type: "savings" }],
    ["accountId", accountId, { accountId }], ["categoryId", categoryId, { categoryId }],
  ] as const) {
    await updateExpenseField(row.id, field, raw);
    assert.deepEqual(await rows(), [Object.assign(expected, change)], "GAS-26 GAS-27 " + field);
  }
  const other = await book((await user()).id);
  for (const [field, id] of [["accountId", (await account(other.id)).id],
    ["categoryId", (await category(other.id)).id]] as const) {
    const bad = form({ ...input, [field]: id });
    assert.ok((await createExpense(undefined, bad))?.error, "LIB-3 create " + field);
    assert.ok((await updateExpenseModal(row.id, undefined, bad))?.error, "LIB-3 modal " + field);
    assert.ok((await updateExpenseField(row.id, field, id))?.error, "LIB-3 inline " + field);
    assert.deepEqual(await rows(), [expected], "LIB-3 unchanged " + field);
  }
  const keep = await expense(bookId, accountId);
  await deleteExpense(row.id);
  assert.deepEqual(await rows(), [keep], "GAS-28 delete only one");
}

async function installments() {
  const bookId = await home();
  const accountId = (await account(bookId)).id;
  const categoryId = (await category(bookId)).id;
  const input = { ...fields, accountId, categoryId, notes: "Office" };
  await createExpense(undefined, form({ ...input, msi: "on", msiMonths: "3" }));
  const rows = () => db.expense.findMany({ where: { bookId }, orderBy: { date: "asc" } });
  const before = await rows();
  const [original, first, ...rest] = before;
  assert.equal(before.length, 4, "GAS-12 original plus three");
  assert.ok(original.excludeFromTotals && original.msiGroupId, "GAS-12 excluded original");
  assert.equal(original.amountCents, 100000, "GAS-12 original amount");
  assert.deepEqual(original.date, new Date(fields.date), "GAS-12 purchase date");
  const parts = [first, ...rest];
  assert.deepEqual(parts.map(p => p.amountCents), [33334, 33333, 33333], "GAS-13 remainder");
  assert.deepEqual(parts.map(p => p.date), ["2027-01-15", "2027-02-15", "2027-03-15"].map(d => new Date(d)), "GAS-14 cutoff");
  assert.equal(before.reduce((sum, p) => sum + (p.excludeFromTotals ? 0 : p.amountCents), 0), 100000, "GAS-15 totals");
  for (const [index, p] of parts.entries()) {
    assert.deepEqual([p.msiGroupId, p.description, p.accountId, p.categoryId, p.type, p.notes],
      [original.msiGroupId, `Desk ${index + 1}/3`, accountId, categoryId, "needs", "Office"], "GAS-12 copied fields");
  }
  assert.ok((await updateExpenseField(first.id, "amount", "12"))?.error, "GAS-29 inline locked");
  assert.ok((await updateExpenseModal(first.id, undefined, form(input)))?.error, "GAS-29 modal locked");
  await deleteExpense(first.id);
  assert.deepEqual(await rows(), before, "GAS-29 installments immutable");

  await updateExpenseModal(original.id, undefined, form({ ...input, date: "2026-03-10", amount: "9.02" }));
  const [edited, ...fresh] = await rows();
  assert.deepEqual([edited.id, edited.amountCents, edited.excludeFromTotals], [original.id, 902, true], "GAS-30 original");
  assert.deepEqual(fresh.map(p => [p.date, p.amountCents]), [
    [new Date("2026-03-15"), 301], [new Date("2026-04-15"), 301], [new Date("2026-05-15"), 300],
  ], "GAS-30 GAS-31 regenerated dates and cents");
  assert.ok(fresh.every(p => !parts.some(old => old.id === p.id)), "GAS-30 old rows removed");
  await updateExpenseField(original.id, "description", "Chair");
  assert.deepEqual((await rows()).map(p => p.description), ["Chair", "Chair 1/3", "Chair 2/3", "Chair 3/3"], "GAS-30 inline");

  const keep = await expense(bookId, accountId);
  const other = await book((await user()).id);
  const foreign = await expense(other.id, (await account(other.id)).id);
  // Force a group collision to exercise the book filter on the actual delete.
  const sibling = await db.expense.update({ where: { id: foreign.id, bookId: other.id }, data: { msiGroupId: original.msiGroupId } });
  await deleteExpense(original.id);
  assert.deepEqual(await rows(), [keep], "GAS-28 only this group");
  assert.deepEqual(await db.expense.findUnique({ where: { id: foreign.id, bookId: other.id } }), sibling, "LIB-3 other book survives");
}

void run(ordinary, installments);
