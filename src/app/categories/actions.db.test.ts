import assert from "node:assert/strict";
import { account, book, category, db, expense, form, home, redirect, run, user } from "@/test-db";
import { createCategory, deleteCategory, updateCategory } from "./actions";

async function categories() {
  const bookId = await home();
  await category((await book((await user()).id)).id);
  const data = form({ name: " Food " });
  await redirect(createCategory(undefined, data), "/categories", "CAT-4 LIB-2 across books");
  const rows = () => db.category.findMany({ where: { bookId } });
  const [row] = await rows();
  assert.equal(row?.name, "Food", "CAT-4 create");
  assert.ok((await createCategory(undefined, data))?.error, "CAT-5 duplicate");
  assert.deepEqual(await rows(), [row], "CAT-5 unchanged");
  await db.categoryBudget.create({ data: { category: { connect: { id: row.id, bookId } }, amountCents: 100 } });
  await redirect(updateCategory(row.id, undefined, form({ name: "Travel" })), "/categories", "CAT-4");
  assert.deepEqual(await rows(), [{ ...row, name: "Travel" }], "CAT-8 rename");
  const used = await category(bookId);
  assert.ok((await updateCategory(row.id, undefined, data))?.error, "CAT-5 duplicate edit");
  await expense(bookId, (await account(bookId)).id, used.id);
  await redirect(deleteCategory(used.id), "/categories?error=hasExpenses", "CAT-11 in use");
  await deleteCategory(row.id);
  assert.deepEqual(await rows(), [used], "CAT-11 delete unused only");
  assert.equal(await db.categoryBudget.count({ where: { category: { bookId } } }), 0, "CAT-12 cascade");
}
void run(categories);
