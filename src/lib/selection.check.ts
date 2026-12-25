// Run: npx tsx src/lib/selection.check.ts
import { deepStrictEqual } from "node:assert";
import { summarizeSelection } from "./selection";

const original = { id: "original", amountCents: 100000, excludeFromTotals: true };
const rows = [
  original,
  { id: "a", amountCents: 33334, excludeFromTotals: false },
  { id: "b", amountCents: 33333, excludeFromTotals: false },
  { id: "c", amountCents: 33333, excludeFromTotals: false },
];
const selectableIds = ["a", "b", "c"];
const none = { selectableIds, count: 0, totalCents: 0, all: false, some: false };

deepStrictEqual(summarizeSelection(rows, new Set()), none);
deepStrictEqual(summarizeSelection(rows, new Set(["original"])), none);
deepStrictEqual(summarizeSelection(rows, new Set(["unknown"])), none);
deepStrictEqual(summarizeSelection(rows, new Set(["b"])), {
  selectableIds, count: 1, totalCents: 33333, all: false, some: true,
});
deepStrictEqual(summarizeSelection(rows, new Set(selectableIds)), {
  selectableIds, count: 3, totalCents: 100000, all: true, some: false,
});
deepStrictEqual(summarizeSelection([original], new Set(["original"])), { ...none, selectableIds: [] });
deepStrictEqual(summarizeSelection([], new Set()), { ...none, selectableIds: [] });
console.log("selection ok");
