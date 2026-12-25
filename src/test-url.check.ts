import assert from "node:assert/strict";
import { checkTestUrl, localUrl } from "../scripts/test-url.mjs";

checkTestUrl(localUrl);
checkTestUrl(localUrl.replace("127.0.0.1", "localhost"));
for (const bad of [
  undefined, "", "postgresql://postgres:test@db.example.supabase.co:55432/myfinances_test",
  ...["127.0.0.1.evil.com", "localhost@evil.com", "127.0.0.1:55432@evil.com",
    "evil.com@localhost", "127.1"].map(host => localUrl.replace("127.0.0.1", host)),
  localUrl.replace("55432", "5432"), localUrl.replace("myfinances_test", "postgres"),
  localUrl + "_other", localUrl + "?host=evil.com", localUrl + "?schema=public",
  localUrl + "#@evil.com", localUrl.replace("test@", "test%40evil.com@"),
]) {
  assert.throws(() => checkTestUrl(bad), /Refusing/, "Constitution 4: reject unsafe database URLs");
}
console.log("test database guard ok");
