import assert from "node:assert/strict";
import { db, form, mailToken, redirect, run, session, snapshot } from "@/test-db";
import { register } from "../register/actions";
import { confirmEmail } from "../confirm-email/actions";
import { requestPasswordReset } from "../forgot-password/actions";
import { resetPassword } from "../reset-password/actions";
import { loginWithPassword } from "./actions";

async function access() {
  const email = "ana@example.com";
  const password = "original password";
  const credentials = form({ name: "Ana", lastName: "Smith", email, password, confirm: password });
  const token = await mailToken(() => register(undefined, credentials), "/confirm-email", "RF-2");
  const read = () => db.user.findUniqueOrThrow({ where: { email } });
  const pending = await read();
  assert.deepEqual([pending.role, pending.emailVerifiedAt], ["user", null], "RF-2 ROL-1 pending");
  assert.equal((await db.userToken.findFirstOrThrow()).tokenHash, session.hashToken(token), "RNF-2 confirmation hash");
  const login = (value = password) => loginWithPassword(undefined, form({ email, password: value }));
  assert.equal((await login())?.pendingEmail, email, "RF-6 pending login");
  await redirect(confirmEmail(undefined, form({ token })), "/login?notice=emailConfirmed", "RF-5");
  assert.ok((await read()).emailVerifiedAt, "RF-5 confirmed");
  assert.equal(await db.userToken.count(), 0, "RF-5 consumed");
  assert.ok((await confirmEmail(undefined, form({ token })))?.error, "RF-5 no replay");
  assert.equal(await db.session.count(), 0, "RF-5 no automatic session");

  for (let i = 1; i <= 5; i++) {
    assert.ok((await login("incorrect"))?.error, "RNF-3 invalid password");
    assert.equal((await read()).failedLoginAttempts, i, "RNF-3 attempts");
  }
  const locked = await read();
  assert.ok(locked.lockedUntil && locked.lockedUntil > new Date(), "RNF-3 locked");
  assert.ok((await login())?.error, "RNF-3 correct password blocked");
  assert.deepEqual(await read(), locked, "RNF-3 no extension");
  assert.equal(await db.session.count(), 0, "RNF-3 no session");
  await db.user.update({ where: { email }, data: { lockedUntil: new Date(0) } });
  await redirect(login(), "/", "RNF-3 expired lock");
  assert.equal((await session.getCurrentUser())?.id, pending.id, "RF-1 real cookie");
  const current = await read();
  assert.deepEqual([current.failedLoginAttempts, current.lockedUntil], [0, null], "RNF-3 cleared");
  await session.createSession(current.id);
  assert.equal(await db.session.count(), 2, "RF-10 two sessions");

  const request = () => mailToken(() => requestPasswordReset(undefined, credentials), "/reset-password", "RF-9");
  const reset = (token: string) => resetPassword(undefined, form({ token, password: "new secret phrase", confirm: "new secret phrase" }));
  const expired = await request();
  await db.userToken.update({ where: { tokenHash: session.hashToken(expired) }, data: { expiresAt: new Date(0) } });
  const before = await snapshot();
  assert.ok((await reset(expired))?.invalid, "RF-10 expired");
  assert.deepEqual(await snapshot(), before, "RF-10 expired link has no effect");
  const valid = await request();
  await db.user.update({ where: { email }, data: { failedLoginAttempts: 5, lockedUntil: locked.lockedUntil } });
  await redirect(reset(valid), "/login?notice=passwordReset", "RF-10 reset");
  assert.equal(await db.session.count(), 0, "RF-10 all sessions closed");
  assert.equal(await db.userToken.count(), 0, "RF-10 link consumed");
  const changed = await read();
  assert.notEqual(changed.passwordHash, current.passwordHash, "RF-10 password changed");
  assert.deepEqual([changed.lockedUntil, changed.failedLoginAttempts], [null, 0], "RF-10 unlocked");
  assert.ok((await reset(valid))?.invalid, "RF-10 reused");
  assert.deepEqual(await read(), changed, "RF-10 no second change");
  await redirect(login("new secret phrase"), "/", "RF-10 new password works");
  assert.equal((await session.getCurrentUser())?.id, current.id, "RF-10 new session");
}
void run(access);
