"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { card, iconButton, inputField, selectField } from "@/lib/styles";
import type { SortDir } from "@/lib/sort";
import { CloseIcon } from "./icons";

type Filter = { id: string; name: string; label: string };

export function ExpenseFilters({
  q,
  month,
  currentMonth,
  periodAll,
  periods,
  sort,
  dir,
  account,
  category,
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
  account?: Filter;
  category?: Filter;
  t: Dictionary["expenses"]["filters"];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [search, setSearch] = useState(q);
  const filters = { account, category };
  const scope = JSON.stringify([q, month, account?.id, category?.id]);
  const [prevScope, setPrevScope] = useState(scope);
  const [selectedMonth, setSelectedMonth] = useState(month);

  if (scope !== prevScope) {
    setPrevScope(scope);
    setSearch(q);
    setSelectedMonth(month);
  }

  function filterHref(nextSearch: string, nextMonth: string, omit?: keyof typeof filters) {
    const params = new URLSearchParams({ month: nextMonth, sort, dir });
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    if (account && omit !== "account") params.set("account", account.id);
    if (category && omit !== "category") params.set("category", category.id);
    return `/expenses?${params.toString()}`;
  }

  function navigate(href: string, replace = false) {
    startTransition(() => {
      if (replace) router.replace(href);
      else router.push(href);
    });
  }

  useEffect(() => {
    clearTimeout(searchTimeout.current);
    return () => clearTimeout(searchTimeout.current);
  }, [scope]);

  function changeMonth(nextMonth: string) {
    clearTimeout(searchTimeout.current);
    setSelectedMonth(nextMonth);
    navigate(filterHref(search, nextMonth));
  }

  function changeSearch(nextSearch: string) {
    clearTimeout(searchTimeout.current);
    setSearch(nextSearch);
    if (nextSearch.trim() !== q) {
      searchTimeout.current = setTimeout(() => navigate(filterHref(nextSearch, selectedMonth), true), 300);
    }
  }

  const hasFilters = Boolean(q || month !== currentMonth || account || category);

  return (
    <search data-pending={isPending ? "" : undefined} aria-busy={isPending}>
      <form
        method="get"
        action="/expenses"
        onSubmit={(event) => {
          event.preventDefault();
          clearTimeout(searchTimeout.current);
          navigate(filterHref(search, selectedMonth), true);
        }}
        className={`flex flex-wrap items-end gap-3 ${card} p-4`}
      >
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="dir" value={dir} />
        {(account || category) && (
          <div className="flex min-w-0 basis-full flex-wrap gap-2">
            {(["account", "category"] as const).map((key) => {
              const filter = filters[key];
              if (!filter) return null;
              const href = filterHref(search, selectedMonth, key);
              return (
                <span key={key} className="inline-flex min-w-0 max-w-full items-center rounded-full bg-primary-soft pl-3 text-sm font-medium text-primary-strong">
                  <input type="hidden" name={key} value={filter.id} />
                  <span className="truncate">{filter.label}: {filter.name}</span>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-label={`${t.removeFilter}: ${filter.name}`}
                    className={iconButton}
                    onNavigate={(event) => {
                      event.preventDefault();
                      clearTimeout(searchTimeout.current);
                      navigate(href);
                    }}
                  >
                    <CloseIcon className="size-4" />
                  </Link>
                </span>
              );
            })}
          </div>
        )}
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
