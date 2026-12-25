"use client";

import { useId } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatCents } from "@/lib/currency";
import { formatDate } from "@/lib/date";
import { isExpenseType } from "@/lib/expense-type";
import { badge, expenseTypeBadge } from "@/lib/styles";
import { SelectionBar, SelectionCell, SelectionHeader, useRowSelection } from "./RowSelection";

type Row = {
  id: string;
  date: Date;
  description: string;
  amountCents: number;
  type: string | null;
  excludeFromTotals: boolean;
  account: { name: string };
  category: { name: string } | null;
};

export function MonthExpensesTable({
  expenses,
  scope,
  locale,
  t,
  expenseTypes,
}: {
  expenses: Row[];
  locale: Locale;
  scope: string;
  t: Pick<Dictionary["expenses"],
    "title" | "tableDate" | "tableDescription" | "tableAccount" | "tableCategory" |
    "tableType" | "tableAmount" | "msiBadge" | "noCategory" | "noType" | "selection"
  >;
  expenseTypes: Dictionary["expenseTypes"];
}) {
  const captionId = useId();
  const selection = useRowSelection(expenses, scope);

  return (
    <>
      <div role="region" tabIndex={0} aria-labelledby={captionId} className="relative max-h-[420px] max-w-full overflow-auto rounded-2xl">
        <table className="w-full min-w-[684px] [&_input]:scroll-mt-14 text-left text-sm [&_:focus]:scroll-mb-28">
          <caption id={captionId} className="sr-only">{t.title}</caption>
          <thead className="sticky top-0 z-10 border-b border-line bg-surface text-xs font-medium text-ink-muted">
            <tr>
              <SelectionHeader selection={selection} copy={t.selection} />
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{t.tableDate}</th>
              <th scope="col" className="px-4 py-3 font-medium">{t.tableDescription}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{t.tableAccount}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{t.tableCategory}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{t.tableType}</th>
              <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-medium">{t.tableAmount}</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((expense) => (
              <tr
                key={expense.id}
                className={`border-b border-line last:border-b-0 transition-colors hover:bg-canvas/60 ${
                  expense.excludeFromTotals ? "bg-canvas" : ""
                }`}
              >
                <SelectionCell
                  selection={selection}
                  copy={t.selection}
                  row={expense}
                  describedBy={`${captionId}-${expense.id}`}
                />
                <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-ink-muted">
                  {formatDate(expense.date, locale)}
                </td>
                <td id={`${captionId}-${expense.id}`} className="px-4 py-3.5 font-semibold text-ink">
                  {expense.description}
                  {expense.excludeFromTotals && (
                    <span className={`${badge} ml-2 bg-primary-soft text-primary-strong`}>
                      {t.msiBadge}
                    </span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-ink-muted">{expense.account.name}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-ink-muted">
                  {expense.category?.name ?? <span className="text-ink-faint">{t.noCategory}</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-ink-muted">
                  {isExpenseType(expense.type) ? (
                    <span className={`${badge} ${expenseTypeBadge[expense.type]}`}>
                      {expenseTypes[expense.type]}
                    </span>
                  ) : (
                    <span className="text-ink-faint">{t.noType}</span>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right font-medium tabular-nums text-ink">
                  {formatCents(expense.amountCents, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SelectionBar selection={selection} copy={t.selection} locale={locale} />
    </>
  );
}
