import assert from "node:assert/strict";
import { book, db, form, mailToken, member, redirect, run, session, snapshot, user } from "@/test-db";
import { confirmEmail } from "../confirm-email/actions";
import { deleteUser, setUserRole, updateUser } from "./actions";

const role = (id: string, role: string) => setUserRole(id, undefined, form({ role }));
const edit = (id: string, email: string) => updateUser(id, undefined, form({ name: "Sam", lastName: "Lee", email }));
const read = (id: string) => db.user.findUniqueOrThrow({ where: { id } });

async function roles() {
  const admin = await user({ role: "admin" });
  const regular = await user();
  const pending = await user({ emailVerifiedAt: null });
  await session.createSession(regular.id);
  const before = await snapshot();
  for (const call of [() => edit(pending.id, pending.email), () => deleteUser(pending.id), () => role(regular.id, "admin")]) {
    await redirect(call(), "/", "ROL-2 non-admin");
    assert.deepEqual(await snapshot(), before, "ROL-2 no changes");
  }
  await session.createSession(admin.id);
  const protectedRows = await snapshot();
  assert.ok((await role(admin.id, "user"))?.error, "ROL-4 last admin");
  assert.ok((await deleteUser(admin.id))?.error, "ROL-5 last admin");
  assert.ok((await role(pending.id, "admin"))?.error, "ROL-4 pending");
  assert.ok((await role(regular.id, "owner"))?.error, "ROL-1 unknown role");
  assert.ok((await role("missing", "admin"))?.error, "ROL-4 missing");
  assert.ok((await edit(regular.id, admin.email))?.fieldErrors?.email, "RF-15 duplicate email");
  assert.deepEqual(await snapshot(), protectedRows, "ROL-4 ROL-5 RF-15 unchanged");
  await role(regular.id, "admin");
  assert.equal((await read(regular.id)).role, "admin", "ROL-4 promoted");
  await redirect(role(admin.id, "user"), "/", "ROL-4 self demotion");
  assert.equal((await session.getCurrentUser())?.role, "user", "ROL-2 same session");
  await redirect(deleteUser(pending.id), "/", "ROL-2 immediate loss of access");
  await session.createSession(regular.id);
  await role(admin.id, "admin");
  await redirect(deleteUser(regular.id), "/login", "RF-17 self deletion");
  assert.equal(await session.getCurrentUser(), null, "RF-17 session invalidated");
  assert.equal(await db.user.count({ where: { id: regular.id } }), 0, "RF-17 deleted");
  assert.equal(await db.user.count({ where: { role: "admin" } }), 1, "ROL-5 admin retained");
}

async function manageUsers() {
  const admin = await user({ role: "admin" });
  const target = await user({ googleId: "linked" });
  const shared = await book(target.id);
  await member(shared.id, admin.id, "editor");
  await book(target.id);
  await session.createSession(target.id);
  await session.createSession(admin.id);
  const email = "new@example.com";
  const token = await mailToken(() => edit(target.id, email), "/confirm-email", "RF-16");
  const edited = await read(target.id);
  assert.deepEqual([edited.name, edited.lastName, edited.email], ["Sam", "Lee", target.email], "RF-15 RF-16 pending change");
  await redirect(confirmEmail(undefined, form({ token })), "/login?notice=emailChanged", "RF-16");
  const changed = await read(target.id);
  assert.deepEqual([changed.email, changed.googleId], [email, "linked"], "RF-16 confirmed change");
  const pending = await user({ emailVerifiedAt: null });
  const corrected = "corrected@example.com";
  await mailToken(() => edit(pending.id, corrected), "/confirm-email", "RF-16 pending account");
  assert.equal((await read(pending.id)).email, corrected, "RF-16 immediate correction");
  assert.equal(await db.userToken.count({ where: { userId: pending.id } }), 1, "RF-16 new link");
  await deleteUser(pending.id);
  await deleteUser(target.id);
  assert.equal(await db.user.count(), 1, "RF-17 only admin left");
  assert.equal(await db.session.count({ where: { userId: target.id } }), 0, "RF-17 sessions closed");
  assert.equal(await db.userToken.count(), 0, "RF-17 links removed");
  assert.deepEqual(await db.book.findMany(), [{ ...shared, ownerId: admin.id }], "LIB-17 shared transferred, private removed");
}

async function concurrentRemoval() {
  const a = await user({ role: "admin" });
  const b = await user({ role: "admin" });
  await session.createSession(a.id);
  const results = await Promise.allSettled([role(a.id, "user"), deleteUser(b.id)]);
  for (const result of results) {
    if (result.status === "rejected") assert.equal(result.reason.message, "redirect:/", "ROL-4 self demotion");
  }
  assert.equal(await db.user.count({ where: { role: "admin" } }), 1, "ROL-4 ROL-5 competing removals");
}
void run(roles, manageUsers, concurrentRemoval);
