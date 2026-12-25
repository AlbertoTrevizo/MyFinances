// Run: npx tsx src/lib/theme.check.ts
import { isTheme, nextTheme, themeCookieName } from "./theme";

const assert = (c: boolean, m: string) => {
  if (!c) throw new Error(m);
};

assert(themeCookieName === "theme", "OSC-3: cookie name");
assert(isTheme("light") && isTheme("dark"), "OSC-3: accepts both themes");
for (const value of [undefined, "", "system", "Dark", "light "]) {
  assert(!isTheme(value), "OSC-1: ignores invalid or missing cookies");
}
assert(nextTheme("light", "light") === "dark", "OSC-3: save dark");
assert(nextTheme("dark", "dark") === "light", "OSC-3: save light");
assert(nextTheme("light", "dark") === null, "OSC-4: return to system dark");
assert(nextTheme("dark", "light") === null, "OSC-4: return to system light");
console.log("theme ok");
