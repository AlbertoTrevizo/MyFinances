"use client";

import { useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatCents } from "@/lib/currency";
import { summarizeSelection, type SelectionRow } from "@/lib/selection";

export function useRowSelection(rows: SelectionRow[], scope: string) {
  const header = useRef<HTMLInputElement>(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set<string>());
  const [prevScope, setPrevScope] = useState(scope);

  if (scope !== prevScope) {
    setPrevScope(scope);
    setSelectedIds(new Set());
  }

  const summary = summarizeSelection(rows, selectedIds);

  function toggle(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function setHeader(input: HTMLInputElement | null) {
    header.current = input;
    if (input) input.indeterminate = summary.some;
  }

  function selectAll(checked: boolean) {
    setSelectedIds(new Set(checked ? summary.selectableIds : []));
  }

  function clear() {
    selectAll(false);
    header.current?.focus({ preventScroll: true });
  }

  return { ...summary, selectedIds, toggle, setHeader, selectAll, clear };
}

type SelectionProps = {
  selection: ReturnType<typeof useRowSelection>;
  copy: Dictionary["expenses"]["selection"];
};

const target = "flex size-11 items-center justify-center sm:h-10";

export function SelectionHeader({ selection, copy }: SelectionProps) {
  const { setHeader, all, selectableIds, selectAll } = selection;
  return (
    <th scope="col" className="w-11">
      <label className={target}>
        <input
          ref={setHeader}
          type="checkbox"
          className="size-4 accent-primary"
          aria-label={copy.selectAll}
          checked={all}
          disabled={!selectableIds.length}
          onChange={(event) => selectAll(event.currentTarget.checked)}
        />
      </label>
    </th>
  );
}

export function SelectionCell({ selection, copy, row, describedBy }: SelectionProps & {
  row: SelectionRow;
  describedBy: string;
}) {
  return (
    <td>
      {row.excludeFromTotals ? (
        <span className="sr-only">{copy.msiExcluded}</span>
      ) : (
        <label className={target}>
          <input
            type="checkbox"
            className="size-4 accent-primary"
            aria-label={copy.selectRow}
            aria-describedby={describedBy}
            checked={selection.selectedIds.has(row.id)}
            onChange={() => selection.toggle(row.id)}
          />
        </label>
      )}
    </td>
  );
}

export function SelectionBar({ selection, copy, locale }: SelectionProps & { locale: Locale }) {
  const { count, totalCents, clear } = selection;
  return (
    <div className={count ? "sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-x-3 rounded-b-2xl border-t border-line bg-surface px-4 py-2 text-sm text-ink" : "sr-only"}>
      <span role="status" className="tabular-nums wrap-anywhere">
        {count > 0 && `${copy.count}: ${count} · ${copy.total}: ${formatCents(totalCents, locale)}`}
      </span>
      {count > 0 && (
        <button type="button" className="min-h-11 font-medium text-primary hover:text-primary-strong" onClick={clear}>
          {copy.clear}
        </button>
      )}
    </div>
  );
}
