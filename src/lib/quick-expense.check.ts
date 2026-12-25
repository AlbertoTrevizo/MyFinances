import assert from "node:assert/strict";
import { bearerKey, fingerprint, quickFields } from "./quick-expense";

const token = "afBC01ab".repeat(8);
assert.equal(bearerKey(`Bearer ${token}`), token);
for (const bad of [null, "", token, "bearer " + token, "Bearer  " + token, "Bearer " + token + " ",
  "Bearer " + token.slice(1), "Bearer " + token + "0", "Bearer " + "z".repeat(64)]) {
  assert.equal(bearerKey(bad), null);
}
const date = "2026-12-24";
const body = { amount: 45, description: " Café ", type: "needs", accountId: "a", categoryId: "c" };
assert.deepEqual(quickFields({ ...body, msi: "on", bookId: "x", date: "y" }, date), {
  ...body, amount: "45", description: "Café", date, notes: "", msi: false, msiMonths: "",
});
for (const bad of [null, [], false, { amount: Infinity }, { amount: ["45"] }]) {
  assert.equal(quickFields(bad, date).amount, "");
}
const expense = { ...body, amountCents: 4500 };
const reordered = { categoryId: "c", accountId: "a", type: "needs", description: " Café ", amountCents: 4500 };
assert.equal(fingerprint(expense), fingerprint(reordered));
for (const change of [{ amountCents: 1 }, { description: "Tea" }, { accountId: "b" }, { type: "wants" }, { categoryId: null }]) {
  assert.notEqual(fingerprint(expense), fingerprint({ ...expense, ...change }));
}
console.log("quick expense ok");
