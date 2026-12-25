import assert from "node:assert/strict";
import { account, book, category, db, member, run, session, snapshot, user } from "@/test-db";
import es from "@/i18n/dictionaries/es";
import { createKey, deleteKey } from "../../shortcut/actions";
import { POST } from "./route";

async function shortcut() {
  const { id: bookId } = await book((await user()).id);
  const editor = await user();
  const membership = await member(bookId, editor.id, "editor");
  await session.createSession(editor.id);
  const accountId = (await account(bookId)).id;
  const categoryId = (await category(bookId)).id;
  let token = await createKey();
  const post = (amount = "45.00") => POST(new Request("http://localhost/api/quick-expense", {
    method: "POST", headers: { authorization: "Bearer " + token },
    body: JSON.stringify({ description: "Coffee", type: "needs", accountId, categoryId, amount }),
  }));
  const responses = await Promise.all(Array.from({ length: 12 }, () => post()));
  assert.ok(responses.every(r => r.status === 200), "ATA-13 simultaneous retries");
  const bodies = await Promise.all(responses.map(r => r.json()));
  assert.equal(bodies.filter(b => b.ok && b.message === es.quickExpense.duplicate).length, 11, "ATA-13 duplicate responses");
  const rows = await db.expense.findMany({ where: { bookId } });
  assert.equal(rows.length, 1, "ATA-13 exactly one expense");
  assert.deepEqual([rows[0].amountCents, rows[0].accountId, rows[0].categoryId], [4500, accountId, categoryId], "ATA-11 expense");
  await deleteKey();
  assert.equal(await db.quickAddKey.count(), 0, "ATA-5 revoked");
  const revoked = await snapshot();
  assert.equal((await post("46")).status, 401, "ATA-5 old key");
  assert.deepEqual(await snapshot(), revoked, "ATA-5 unchanged");
  token = await createKey();
  await db.bookMember.update({ where: { id: membership.id }, data: { role: "viewer" } });
  const viewer = await snapshot();
  assert.equal((await post("47")).status, 401, "ATA-7 downgraded");
  assert.deepEqual(await snapshot(), viewer, "ATA-7 unchanged");
  await deleteKey();
  assert.equal(await db.quickAddKey.count(), 0, "ATA-5 viewer may revoke own key");
}
void run(shortcut);
