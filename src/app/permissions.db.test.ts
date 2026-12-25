import assert from "node:assert/strict";
import { account, book, category, db, expense, form, member, redirect, run, session, snapshot, user } from "@/test-db";
import * as accounts from "./accounts/actions";
import * as categories from "./categories/actions";
import * as expenses from "./expenses/actions";
import * as budget from "./budget/actions";
import { createKey, deleteKey } from "./shortcut/actions";

async function permissions() {
  const owner = await user();
  const { id: bookId } = await book(owner.id);
  const other = await book(owner.id);
  const accountId = (await account(bookId)).id;
  const categoryId = (await category(bookId)).id;
  const unused = (await category(bookId, "Unused")).id;
  const empty = (await account(bookId, "Empty")).id;
  const { id } = await expense(bookId, accountId, categoryId);
  await db.categoryBudget.create({ data: { category: { connect: { id: categoryId, bookId } }, amountCents: 500 } });
  const data = form({ bookId, accountId, categoryId, description: "New", date: "2026-01-02",
    type: "needs", amount: "21", name: "New", needs: "10", wants: "2", savings: "3" });
  const scoped = {
    createExpense: () => expenses.createExpense(undefined, data),
    updateExpenseModal: () => expenses.updateExpenseModal(id, undefined, data),
    updateExpenseField: () => expenses.updateExpenseField(id, "amount", "20"),
    deleteExpense: () => expenses.deleteExpense(id),
    updateAccount: () => accounts.updateAccount(accountId, undefined, data),
    updateAccountField: () => accounts.updateAccountField(accountId, "type", "Cash"),
    deleteAccount: () => accounts.deleteAccount(empty),
    updateCategory: () => categories.updateCategory(categoryId, undefined, data),
    deleteCategory: () => categories.deleteCategory(unused),
    addCategoryBudget: () => budget.addCategoryBudget(undefined, form({ categoryId: unused, amount: "4" })),
    updateCategoryBudget: () => budget.updateCategoryBudget(categoryId, undefined, data),
    deleteCategoryBudget: () => budget.deleteCategoryBudget(categoryId),
  };
  const active = {
    createAccount: () => accounts.createAccount(undefined, data),
    createCategory: () => categories.createCategory(undefined, data),
    saveBudgets: () => budget.saveBudgets(undefined, data),
    createKey,
  };
  for (const access of ["anonymous", "viewer", "foreign viewer", "foreign editor"] as const) {
    if (access !== "anonymous") {
      const activeBookId = access === "viewer" ? bookId : other.id;
      const actor = await user({ activeBook: { connect: { id: activeBookId } } });
      await member(activeBookId, actor.id, access === "foreign editor" ? "editor" : "viewer");
      await session.createSession(actor.id);
    }
    const before = await snapshot();
    for (const [name, call] of Object.entries({ ...scoped, ...active })) {
      const rule = `LIB-3 ATA-1 ${access} ${name}`;
      if (access === "foreign editor") {
        if (name in active) continue;
        const result = await call().catch(error => {
          if (error.message !== "404") throw error;
          return { error: "404" };
        });
        assert.ok(result && typeof result === "object" && "error" in result && result.error, rule);
      } else {
        await redirect(call(), access === "anonymous" ? "/login" : "/", rule);
      }
      assert.deepEqual(await snapshot(), before, rule);
    }
    if (access === "anonymous") {
      await redirect(deleteKey(), "/login", "ATA-5 RF-1");
      assert.deepEqual(await snapshot(), before, "ATA-5 RF-1 unchanged");
    }
  }
  // These actions have no target ID. An editor can only write to their own active book.
  await redirect(active.createAccount(), "/accounts", "LIB-3");
  await redirect(active.createCategory(), "/categories", "LIB-3");
  await redirect(active.saveBudgets(), "/budget", "LIB-3");
  await createKey();
  const target = await db.book.findUniqueOrThrow({ where: { id: bookId },
    include: { accounts: true, categories: true, budgets: true, quickAddKeys: true } });
  assert.deepEqual([target.accounts.length, target.categories.length, target.budgets.length, target.quickAddKeys.length],
    [2, 2, 0, 0], "LIB-3 ATA-2 forged book ignored");
}
void run(permissions);
