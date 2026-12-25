"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { card, inputField, selectField } from "@/lib/styles";
import type { SortDir } from "@/lib/sort";

export function ExpenseFilters({
  q,
  month,
  currentMonth,
  periodAll,
  periods,
  sort,
  dir,
  t,
}: {
  q: string;
  month: string;
  currentMonth: string;
  periodAll: string;
  periods: {
    year: string;
    label: string;
    yearLabel: string;
    months: { value: string; label: string }[];
  }[];
  sort: string;
  dir: SortDir;
  t: Dictionary["expenses"]["filters"];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [search, setSearch] = useState(q);
  const [prevQ, setPrevQ] = useState(q);
  const [selectedMonth, setSelectedMonth] = useState(month);
  const [prevMonth, setPrevMonth] = useState(month);

  if (q !== prevQ || month !== prevMonth) {
    setPrevQ(q);
    setPrevMonth(month);
    setSearch(q);
    setSelectedMonth(month);
  }

  function navigate(nextSearch: string, nextMonth: string, replace = false) {
    const params = new URLSearchParams({ month: nextMonth, sort, dir });
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    const href = `/expenses?${params.toString()}`;
    startTransition(() => {
      if (replace) router.replace(href);
      else router.push(href);
    });
  }

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    return () => clearTimeout(searchTimeout.current);
  }, [q, month]);

  function changeMonth(nextMonth: string) {
    clearTimeout(searchTimeout.current);
    setSelectedMonth(nextMonth);
    navigate(search, nextMonth);
  }

  function changeSearch(nextSearch: string) {
    clearTimeout(searchTimeout.current);
    setSearch(nextSearch);
    if (nextSearch.trim() !== q) {
      searchTimeout.current = setTimeout(() => navigate(nextSearch, selectedMonth, true), 300);
    }
  }

  const hasFilters = Boolean(q || month !== currentMonth);

  return (
    <search data-pending={isPending ? "" : undefined} aria-busy={isPending}>
      <form
        method="get"
        action="/expenses"
        onSubmit={(event) => {
          event.preventDefault();
          clearTimeout(searchTimeout.current);
          navigate(search, selectedMonth, true);
        }}
        className={`flex flex-wrap items-end gap-3 ${card} p-4`}
      >
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        <label className="flex min-w-0 basis-full flex-col gap-1.5 sm:flex-1">
          <span className="text-sm font-medium text-ink-muted">{t.searchLabel}</span>
          <input
            type="search"
            name="q"
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className={inputField}
          />
        </label>

        <label className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:min-w-52">
          <span className="text-sm font-medium text-ink-muted">{t.periodLabel}</span>
          <select
            name="month"
            value={selectedMonth}
            onChange={(e) => changeMonth(e.target.value)}
            className={selectField}
          >
            <option value="all">{periodAll}</option>
            {periods.map(({ year, label, yearLabel, months }) => (
              <optgroup key={year} label={label}>
                <option value={year}>{yearLabel}</option>
                {months.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        {hasFilters && (
          <Link
            href="/expenses"
            onClick={() => {
              clearTimeout(searchTimeout.current);
              setSearch(q);
            }}
            className="text-sm font-medium text-ink-muted underline underline-offset-2 hover:text-ink"
          >
            {t.clear}
          </Link>
        )}
      </form>
    </search>
  );
}
