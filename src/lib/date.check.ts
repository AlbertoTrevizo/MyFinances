// Run: npx tsx src/lib/date.check.ts
import { deepStrictEqual } from "node:assert";
import { currentDateKey, currentMonthKey, dateToInputValue, expensePeriods, formatDate, formatMexicoDate, formatMonth, inputValueToDate, monthBounds, monthKey, parseMonthKey, parsePeriod, periodBounds, previousMonthKey } from "./date";

const assert = (c: boolean, m: string) => {
  if (!c) throw new Error(m);
};
deepStrictEqual(currentDateKey(new Date("2026-06-12T00:00:00Z")), "2026-06-11");
deepStrictEqual(currentDateKey(new Date("2026-06-12T06:00:00Z")), "2026-06-12");
deepStrictEqual(currentDateKey(new Date("2027-01-01T05:59:59Z")), "2026-12-31");
deepStrictEqual(currentDateKey(new Date("2027-01-01T06:00:00Z")), "2027-01-01");
const evening = new Date("2026-12-25T01:50:00Z");
const midnight = new Date("2026-12-25T06:00:00Z");
deepStrictEqual(formatMexicoDate(evening, "es"), "24 dic 2026");
deepStrictEqual(formatMexicoDate(evening, "en"), "Dec 24, 2026");
deepStrictEqual(formatMexicoDate(midnight, "es"), "25 dic 2026");
deepStrictEqual(formatMexicoDate(midnight, "en"), "Dec 25, 2026");
const utcDate = new Date("2026-11-24T00:00:00Z");
assert(formatDate(utcDate) === "24 nov 2026", "GAS-16: default Spanish date uses UTC rather than the previous Mexican day");
assert(formatDate(utcDate, "es") === "24 nov 2026", "GAS-16: Spanish date uses UTC");
assert(formatDate(utcDate, "en") === "Nov 24, 2026", "GAS-16: English date uses UTC");
assert(dateToInputValue(utcDate) === "2026-11-24", "GAS-25/GAS-6: editing uses the UTC calendar date");
assert(dateToInputValue(new Date("2026-12-01T01:00:00+02:00")) === "2026-11-30", "GAS-25/GAS-6: editing converts an offset to UTC");
assert(inputValueToDate("2026-11-24")?.toISOString() === "2026-11-24T00:00:00.000Z", "GAS-6: date input is stored at UTC midnight");
for (const invalid of ["", "2026-1-01", "2026-01-1", "24/11/2026", " 2026-11-24 ", "2026-11-24T00:00:00Z", "2026-00-10", "2026-13-01"]) {
  assert(inputValueToDate(invalid) === null, `GAS-6: rejects invalid date input ${JSON.stringify(invalid)}`);
}
assert(monthKey(new Date("2026-01-01T00:00:00Z")) === "2026-01", "GAS-19: month keys pad January and use UTC");
assert(monthKey(new Date("2026-12-01T01:00:00+02:00")) === "2026-11", "GAS-19: month keys use the UTC month of an offset date");
assert(monthKey(new Date("0050-01-01T00:00:00Z")) === "0050-01", "GAS-19: month keys pad year 50 to four digits");
assert(monthKey(new Date("0000-12-01T00:00:00Z")) === "0000-12", "GAS-19: month keys pad year zero to four digits");
for (const [key, previous] of [
  ["2026-01", "2025-12"],
  ["2026-11", "2026-10"],
  ["2026-10", "2026-09"],
  ["0050-01", "0049-12"],
] as const) {
  assert(previousMonthKey(key) === previous, `RED-14/INI-1: ${key} follows ${previous} in UTC, preserving padded years and months`);
}
for (const [key, es, en] of [
  ["2026-11", "Noviembre 2026", "November 2026"],
  ["2026-01", "Enero 2026", "January 2026"],
  ["2026-12", "Diciembre 2026", "December 2026"],
] as const) {
  const month = parseMonthKey(key)!;
  assert(formatMonth(month) === es, `INI-2/GAS-20: ${key} defaults to capitalized Spanish without de`);
  assert(formatMonth(month, "es") === es, `INI-2/GAS-20: ${key} Spanish month and year have one space without de`);
  assert(formatMonth(month, "en") === en, `INI-2/GAS-20: ${key} English month starts with a capital`);
}
assert(formatMonth(new Date("2026-12-01T01:00:00+02:00"), "es") === "Noviembre 2026", "INI-2/GAS-20: Spanish month uses UTC across a month boundary");
assert(formatMonth(new Date("2026-12-01T01:00:00+02:00"), "en") === "November 2026", "INI-2/GAS-20: English month uses UTC across a month boundary");
assert(formatMonth(new Date("2026-01-01T01:00:00+02:00"), "en") === "December 2025", "INI-2/GAS-20: year uses UTC across a year boundary");
assert(formatMonth(parseMonthKey("0050-01")!, "es") === "Enero 50", "INI-2/GAS-20: Spanish early year is a plain number");
assert(formatMonth(parseMonthKey("0050-01")!, "en") === "January 50", "INI-2/GAS-20: English early year is a plain number");
assert(formatMonth(parseMonthKey("0000-01")!) === "Enero 0", "INI-2/GAS-20: year zero stays a plain number");
const at = (iso: string) => currentMonthKey(new Date(iso));
const before = currentMonthKey(new Date());
const current = currentMonthKey();
const after = currentMonthKey(new Date());
assert(current === before || current === after, "GAS-19: omitted current time defaults to now, including across a month boundary");
assert(at("2026-12-01T00:30:00Z") === "2026-11", "GAS-19: 18:30 in Mexico on Nov 30 is still November");
assert(at("2026-12-01T05:59:00Z") === "2026-11", "GAS-19: 23:59 in Mexico on Nov 30 is still November");
assert(at("2026-12-01T06:00:00Z") === "2026-12", "GAS-19: midnight in Mexico starts December");
assert(at("2027-01-01T05:59:00Z") === "2026-12", "GAS-19: year boundary");

assert(parseMonthKey("0001-01")?.toISOString() === "0001-01-01T00:00:00.000Z", "GAS-19: early year is preserved exactly");
assert(parseMonthKey("0000-01")?.toISOString() === "0000-01-01T00:00:00.000Z", "GAS-19: year zero is preserved exactly");
assert(parseMonthKey("0099-12")?.toISOString() === "0099-12-01T00:00:00.000Z", "GAS-19: year 99 is preserved exactly");
assert(parseMonthKey("2026-01")?.toISOString() === "2026-01-01T00:00:00.000Z", "GAS-19: normal January is unchanged");
assert(parseMonthKey("2026-12")?.toISOString() === "2026-12-01T00:00:00.000Z", "GAS-19: normal December is unchanged");
assert(parseMonthKey("2026-00") === null, "GAS-19: month zero is invalid");
assert(parseMonthKey("2026-13") === null, "GAS-19: month thirteen is invalid");
assert(parseMonthKey("2026-1") === null, "GAS-19: month needs two digits");
assert(parseMonthKey("abcd-01") === null, "GAS-19: year must be numeric");

const earlyJanuary = monthBounds("0001-01");
assert(earlyJanuary.start.toISOString() === "0001-01-01T00:00:00.000Z", "GAS-19: early month start");
assert(earlyJanuary.endExclusive.toISOString() === "0001-02-01T00:00:00.000Z", "GAS-19: early month end keeps exact year");
assert(monthBounds("0099-12").endExclusive.toISOString() === "0100-01-01T00:00:00.000Z", "GAS-19: year 99 rolls into year 100");
const yearFifty = monthBounds("0050-01");
assert(yearFifty.start.toISOString() === "0050-01-01T00:00:00.000Z", "GAS-19: dashboard month starts in year 50");
assert(yearFifty.endExclusive.toISOString() === "0050-02-01T00:00:00.000Z", "GAS-19: dashboard month ends in year 50");

const november = monthBounds("2026-11");
assert(november.start.toISOString() === "2026-11-01T00:00:00.000Z", "GAS-19: month starts at UTC midnight");
assert(november.endExclusive.toISOString() === "2026-12-01T00:00:00.000Z", "GAS-19: exclusive next month");
const december = monthBounds("2026-12");
assert(december.start.toISOString() === "2026-12-01T00:00:00.000Z", "GAS-19: December start");
assert(december.endExclusive.toISOString() === "2027-01-01T00:00:00.000Z", "GAS-19: December rolls into next year");
const february = monthBounds("2028-02");
assert(february.start.toISOString() === "2028-02-01T00:00:00.000Z", "GAS-19: leap February start");
assert(february.endExclusive.toISOString() === "2028-03-01T00:00:00.000Z", "GAS-19: leap February end");

const periods = (dates: string[], selected = "all") =>
  expensePeriods(dates.map((iso) => new Date(iso)), "2026-11", selected);
const currentGroup = { year: "2026", months: ["2026-11"] };
deepStrictEqual(periods([]), [currentGroup], "GAS-21: without expenses, all adds nothing to the current month");
deepStrictEqual(periods(["2026-11-02", "2026-11-22"], "2026-11"), [currentGroup],
  "GAS-21: duplicate expenses, current and selected months collapse");
deepStrictEqual(periods(["2026-02-10", "0202-06-12", "2028-03-12", "2026-12-10", "2028-03-20"]), [
  { year: "2028", months: ["2028-03"] },
  { year: "2026", months: ["2026-12", "2026-11", "2026-02"] },
  { year: "0202", months: ["0202-06"] },
], "GAS-21: newest years and months first, including future installments and only the padded typo month");
deepStrictEqual(periods([], "2024-05"), [currentGroup, { year: "2024", months: ["2024-05"] }],
  "GAS-21: a selected month without expenses remains available");
deepStrictEqual(periods([], "2024"), [currentGroup, { year: "2024", months: [] }],
  "GAS-21: a selected year without expenses adds no months");
deepStrictEqual(periods(["2024-03-15"], "2024"), [currentGroup, { year: "2024", months: ["2024-03"] }],
  "GAS-21: a selected year with expenses appears once with its months");
deepStrictEqual(periods(["2025-01-01T00:00:00Z", "2025-05-01T00:00:00Z", "2026-01-01T01:00:00+02:00"]), [
  currentGroup,
  { year: "2025", months: ["2025-12", "2025-05", "2025-01"] },
], "GAS-21: month and year boundaries use UTC");

for (const key of ["2026-01", "2026-12", "0000-01", "0099-12"]) {
  assert(JSON.stringify(parsePeriod(key)) === JSON.stringify({ kind: "month", key }), `GAS-19: parses month period ${key}`);
}
for (const key of ["2026", "0000", "0001", "0099", "9999"]) {
  assert(JSON.stringify(parsePeriod(key)) === JSON.stringify({ kind: "year", year: Number(key) }), `GAS-19: parses year period ${key}`);
}
assert(JSON.stringify(parsePeriod("all")) === JSON.stringify({ kind: "all" }), "GAS-19: parses all dates");
for (const invalid of ["", "2026-13", "2026-00", "2026-1", "abc", "20261", "202", " 2026", "2026 ", "ALL", "all ", "2026-11-25", "2026,2027"]) {
  assert(parsePeriod(invalid) === null, `GAS-19: rejects invalid period ${JSON.stringify(invalid)}`);
}
for (const odd of [["2026"], ["2026", "2027"], ["2026-11"], ["all"], [], null, undefined, 2026, {}]) {
  assert(parsePeriod(odd as unknown as string) === null, `GAS-19: rejects non-string period ${JSON.stringify(odd)}`);
}
assert(periodBounds({ kind: "all" }) === null, "GAS-19: all dates has no bounds");
for (const key of ["2026-12", "0000-01"]) {
  const bounds = periodBounds({ kind: "month", key });
  assert(JSON.stringify(bounds) === JSON.stringify(monthBounds(key)), `GAS-19: month period retains bounds ${key}`);
}
for (const key of ["2026", "0000", "0099", "9999"]) {
  const bounds = periodBounds({ kind: "year", year: Number(key) })!;
  assert(bounds.start.toISOString() === `${key}-01-01T00:00:00.000Z`, `GAS-19: year ${key} starts at UTC midnight`);
  const nextYear = key === "9999" ? "+010000" : String(Number(key) + 1).padStart(4, "0");
  assert(bounds.endExclusive.toISOString() === `${nextYear}-01-01T00:00:00.000Z`, `GAS-19: year ${key} ends at next UTC year`);
}
const year2026 = periodBounds({ kind: "year", year: 2026 })!;
const in2026 = (iso: string) => {
  const date = new Date(iso);
  return date >= year2026.start && date < year2026.endExclusive;
};
assert(!in2026("2025-12-31T23:59:59Z"), "GAS-19: year excludes the previous year's last second");
assert(in2026("2026-01-01T00:00:00Z"), "GAS-19: year includes its first UTC instant");
assert(in2026("2026-12-31T23:59:59Z"), "GAS-19: year includes its last UTC second");
assert(!in2026("2027-01-01T00:00:00Z"), "GAS-19: year excludes the next year's first instant");
console.log("date ok");
