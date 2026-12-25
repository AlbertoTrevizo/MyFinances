import assert from "node:assert/strict";
import es from "@/i18n/dictionaries/es";
import { account, category, db, expense, form, home, redirect, run } from "@/test-db";
import { addCategoryBudget, deleteCategoryBudget, saveBudgets, updateCategoryBudget } from "./actions";

async function budgets() {
  const bookId = await home();
  const save = (savings: string, needs = "1.05") => saveBudgets(undefined, form({ needs, wants: "", savings }));
  const rows = () => db.budget.findMany({ where: { bookId }, orderBy: { type: "asc" } });
  await redirect(save("2"), "/budget", "PRE-4 save");
  const before = await rows();
  assert.deepEqual(before.map(b => [b.type, b.amountCents]), [["needs", 105], ["savings", 200], ["wants", 0]], "PRE-2 PRE-4 all types");
  assert.ok((await save("-1", "9"))?.error, "PRE-4 invalid last amount");
  assert.deepEqual(await rows(), before, "PRE-4 no partial save");
  await redirect(save("0", "3"), "/budget", "PRE-4 update");
  assert.deepEqual((await rows()).map(b => b.amountCents), [300, 0, 0], "PRE-14 replace");

  const { id: categoryId } = await category(bookId);
  const keep = await expense(bookId, (await account(bookId)).id, categoryId);
  const amounts = async () => (await db.categoryBudget.findMany({ where: { categoryId, category: { bookId } } })).map(b => b.amountCents);
  await redirect(addCategoryBudget(undefined, form({ categoryId, amount: "5.01" })), "/budget", "PRE-6");
  assert.deepEqual(await amounts(), [501], "PRE-6 added");
  const duplicate = { categoryId, amount: "9.99" };
  assert.deepEqual(await addCategoryBudget(undefined, form(duplicate)), {
    error: es.budget.errors.categoryAlreadyBudgeted, values: duplicate,
  }, "PRE-6 reject duplicate");
  assert.deepEqual(await amounts(), [501], "PRE-6 preserve original amount");
  await redirect(updateCategoryBudget(categoryId, undefined, form({ amount: "8" })), "/budget", "PRE-7");
  assert.deepEqual(await amounts(), [800], "PRE-7 updated");
  await deleteCategoryBudget(categoryId);
  assert.deepEqual(await amounts(), [], "PRE-7 removed");
  assert.deepEqual(await db.expense.findMany({ where: { bookId } }), [keep], "PRE-7 expense retained");
  assert.equal(await db.category.count({ where: { bookId } }), 1, "PRE-7 category retained");
}

async function simultaneousAdds() {
  const bookId = await home();
  const { id: categoryId } = await category(bookId);
  const inputs = ["3", "7"].map(amount => ({ categoryId, amount }));
  const results = await Promise.allSettled(inputs.map(values => addCategoryBudget(undefined, form(values))));
  // The successful action throws a redirect.
  const winner = results.findIndex(result => result.status === "rejected");
  assert.notEqual(winner, -1, "PRE-6 one success");
  assert.deepEqual(results[winner], { status: "rejected", reason: new Error("redirect:/budget") });
  assert.deepEqual(results[1 - winner], {
    status: "fulfilled", value: { error: es.budget.errors.categoryAlreadyBudgeted, values: inputs[1 - winner] },
  }, "PRE-6 one conflict");
  const rows = await db.categoryBudget.findMany({ where: { categoryId, category: { bookId } } });
  assert.deepEqual(rows.map(row => row.amountCents), [Number(inputs[winner].amount) * 100], "PRE-6 winner retained");
}
void run(budgets, simultaneousAdds);
