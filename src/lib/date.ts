import type { Locale } from "@/i18n/config";

const dateFormatters: Record<Locale, Intl.DateTimeFormat> = {
  es: new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }),
};

export function formatDate(date: Date, locale: Locale = "es"): string {
  return dateFormatters[locale].format(date);
}

export function dateToInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function inputValueToDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function monthKey(date: Date): string {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

const currentDateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Mexico_City",
});

export function currentDateKey(now: Date = new Date()): string {
  return currentDateFormatter.format(now);
}

export function formatMexicoDate(instant: Date, locale: Locale): string {
  return formatDate(inputValueToDate(currentDateKey(instant))!, locale);
}

export function currentMonthKey(now: Date = new Date()): string {
  return currentDateKey(now).slice(0, 7);
}

export function parseMonthKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, 1);
  return date;
}

export function monthBounds(key: string): { start: Date; endExclusive: Date } {
  const start = parseMonthKey(key)!;
  const endExclusive = new Date(start.getTime());
  endExclusive.setUTCMonth(start.getUTCMonth() + 1);
  return { start, endExclusive };
}

type Period = { kind: "month"; key: string } | { kind: "year"; year: number } | { kind: "all" };

export function parsePeriod(value: string): Period | null {
  if (typeof value !== "string") return null;
  if (value === "all") return { kind: "all" };
  if (parseMonthKey(value)) return { kind: "month", key: value };
  if (/^\d{4}$/.test(value)) return { kind: "year", year: Number(value) };
  return null;
}

export function periodBounds(period: Period): { start: Date; endExclusive: Date } | null {
  if (period.kind === "all") return null;
  if (period.kind === "month") return monthBounds(period.key);
  const start = parseMonthKey(`${String(period.year).padStart(4, "0")}-01`)!;
  const endExclusive = new Date(start.getTime());
  endExclusive.setUTCFullYear(period.year + 1);
  return { start, endExclusive };
}

export function previousMonthKey(key: string): string {
  const date = parseMonthKey(key)!;
  date.setUTCMonth(date.getUTCMonth() - 1);
  return monthKey(date);
}

export function expensePeriods(
  dates: Date[],
  currentMonth: string,
  selected: string,
): { year: string; months: string[] }[] {
  const groups = new Map<string, Set<string>>();
  if (selected.length === 4) groups.set(selected, new Set());

  function addMonth(key: string) {
    const year = key.slice(0, 4);
    if (!groups.has(year)) groups.set(year, new Set());
    groups.get(year)!.add(key);
  }

  addMonth(currentMonth);
  if (selected.length === 7) addMonth(selected);
  for (const date of dates) addMonth(monthKey(date));

  return [...groups.keys()].sort().reverse().map((year) => ({
    year,
    months: [...groups.get(year)!].sort().reverse(),
  }));
}

const monthFormatters: Record<Locale, Intl.DateTimeFormat> = {
  es: new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" }),
  en: new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "UTC" }),
};

export function formatMonth(date: Date, locale: Locale = "es"): string {
  const label = monthFormatters[locale].format(date);
  return `${label.charAt(0).toUpperCase() + label.slice(1)} ${date.getUTCFullYear()}`;
}
