import assert from "node:assert/strict";
import { account, book, db, expense, form, home, redirect, run, user } from "@/test-db";
import { createAccount, deleteAccount, updateAccount, updateAccountField } from "./actions";

async function accounts() {
  const bookId = await home();
  await account((await book((await user()).id)).id);
  const data = form({ name: " Card ", type: "Debit" });
  await redirect(createAccount(undefined, data), "/accounts", "CUE-5 LIB-2 across books");
  const rows = () => db.account.findMany({ where: { bookId } });
  const [row] = await rows();
  assert.equal(row?.name, "Card", "CUE-5 create");
  assert.ok((await createAccount(undefined, data))?.error, "CUE-7 duplicate");
  assert.deepEqual(await rows(), [row], "CUE-7 no duplicate");
  await redirect(updateAccount(row.id, undefined, form({ name: "Bank", type: "Credit", cutoffDay: "10" })), "/accounts", "CUE-5");
  const edited = { ...row, name: "Bank", type: "Credit", cutoffDay: 10 };
  assert.deepEqual(await rows(), [edited], "CUE-5 update");
  await updateAccountField(row.id, "type", "Cash");
  await updateAccountField(row.id, "paymentDay", "31");
  await updateAccountField(row.id, "cutoffDay", "");
  const final = { ...edited, type: "Cash", paymentDay: 31, cutoffDay: null };
  assert.deepEqual(await rows(), [final], "CUE-10 inline");
  const used = await account(bookId);
  assert.ok((await updateAccount(row.id, undefined, data))?.error, "CUE-7 duplicate edit");
  await expense(bookId, used.id);
  await redirect(deleteAccount(used.id), "/accounts?error=hasExpenses", "CUE-14 in use");
  await deleteAccount(row.id);
  assert.deepEqual(await rows(), [used], "CUE-14 delete unused only");
}
void run(accounts);
