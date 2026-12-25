export type SelectionRow = { id: string; amountCents: number; excludeFromTotals: boolean };

export function summarizeSelection(rows: SelectionRow[], selectedIds: ReadonlySet<string>) {
  const selectableIds: string[] = [];
  let count = 0;
  let totalCents = 0;

  for (const row of rows) {
    if (row.excludeFromTotals) continue;
    selectableIds.push(row.id);
    if (selectedIds.has(row.id)) {
      count++;
      totalCents += row.amountCents;
    }
  }

  const all = selectableIds.length > 0 && count === selectableIds.length;
  return { selectableIds, count, totalCents, all, some: count > 0 && !all };
}
