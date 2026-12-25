import assert from "node:assert/strict";
import { cookies, db, run, session, snapshot, user } from "@/test-db";
import { GET } from "./route";

async function google() {
  let profile = { sub: "one", email: "one@gmail.com", email_verified: false, given_name: "Ana", family_name: "Lee" };
  let calls = 0;
  globalThis.fetch = async url => {
    calls++;
    if (url === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "test" });
    if (url === "https://www.googleapis.com/oauth2/v3/userinfo") return Response.json(profile);
    throw new Error("Unexpected URL");
  };
  // The callback requires nonempty credentials even with a fake transport.
  process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_SECRET = "stub";
  async function callback(path: string, state = "match") {
    cookies.clear();
    cookies.set("google_oauth_state", "match");
    const response = await GET(new Request("http://localhost:3000/api/auth/google/callback?code=test&state=" + state));
    assert.equal(response.headers.get("location"), "http://localhost:3000" + path, "RF-7 RF-8 redirect");
    assert.ok(!cookies.has("google_oauth_state"), "RF-7 consume state");
  }
  const before = await snapshot();
  await callback("/login?error=google_failed", "wrong");
  assert.equal(calls, 0, "RF-7 state mismatch");
  await callback("/login?error=google_unverified");
  assert.deepEqual(await snapshot(), before, "RF-7 rejected callbacks");
  profile.email_verified = true;
  await callback("/");
  const created = await session.getCurrentUser();
  assert.ok(created?.emailVerifiedAt, "RF-7 verified session");
  assert.deepEqual([created.name, created.lastName, created.email, created.googleId, created.role],
    ["Ana", "Lee", profile.email, "one", "user"], "RF-7 ROL-1 new Google account");
  await callback("/");
  assert.equal((await session.getCurrentUser())?.id, created.id, "RF-8 returning identity");
  for (const pending of [false, true]) {
    const sub = pending ? "pending" : "existing";
    profile = { ...profile, sub, email: sub + "@gmail.com" };
    const existing = await user({ email: profile.email, emailVerifiedAt: pending ? null : new Date(),
      passwordHash: "old", passwordSalt: "salt" });
    if (pending) await db.userToken.create({ data: { userId: existing.id, purpose: "confirm", tokenHash: "old", expiresAt: new Date(Date.now() + 60000) } });
    await callback("/");
    const linked = await session.getCurrentUser();
    assert.ok(linked?.emailVerifiedAt, "RF-8 linked session");
    assert.deepEqual([linked.id, linked.googleId, linked.passwordHash], [existing.id, sub, pending ? null : "old"], "RF-8 linked by email");
    assert.equal(await db.userToken.count(), 0, "RF-8 pending links retired");
  }
  assert.equal(await db.user.count(), 3, "RF-8 no duplicates");
}
void run(google);
