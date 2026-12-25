"use client";

import { useActionState, useEffect, useState } from "react";
import type { ActionState } from "./actions";
import type { Dictionary } from "@/i18n/dictionaries";
import { EXPENSE_TYPES } from "@/lib/expense-type";
import { MSI_MAX_MONTHS, MSI_MIN_MONTHS } from "@/lib/msi";
import { buttonPrimary, inputField, selectField } from "@/lib/styles";

const field = `${inputField} w-full min-w-0 max-sm:py-1`;
const select = `${selectField} w-full min-w-0 truncate max-sm:py-1`;

const initialState: ActionState = undefined;

type Option = { id: string; label: string; cutoffDay?: number | null };

export function ExpenseForm({
  action,
  accounts,
  categories,
  defaultValues,
  submitLabel,
  form,
  noCategory,
  expenseTypes,
  allowMsi = false,
  saving,
  onSuccess,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  accounts: Option[];
  categories: Option[];
  defaultValues?: {
    description: string;
    notes?: string;
    amount: string;
    date: string;
    accountId: string;
    categoryId: string;
    type: string;
  };
  submitLabel: string;
  form: Dictionary["expenses"]["form"];
  noCategory: string;
  expenseTypes: Dictionary["expenseTypes"];
  allowMsi?: boolean;
  saving: string;
  onSuccess?: () => void;
}) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const values = state?.values ?? defaultValues;
  const [accountId, setAccountId] = useState(defaultValues?.accountId ?? "");
  const [msiEnabled, setMsiEnabled] = useState(false);
  const msiMonths = state?.values?.msi ? state.values.msiMonths : 3;

  useEffect(() => {
    if (state !== undefined && !state.error) {
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const selectedAccount = accounts.find((account) => account.id === accountId);
  const canMsi = allowMsi && Boolean(selectedAccount?.cutoffDay);

  return (
    <form action={formAction} className="grid grid-cols-2 gap-3 max-sm:gap-y-2.5">
      <label className="col-span-full flex min-w-0 flex-col gap-0.5 sm:col-span-1 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">
          {form.descriptionLabel}
        </span>
        <input
          name="description"
          type="text"
          required
          defaultValue={values?.description}
          placeholder={form.descriptionPlaceholder}
          className={field}
        />
      </label>

      <label className="col-span-full flex min-w-0 flex-col gap-0.5 sm:col-span-1 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.amountLabel}</span>
        <input
          name="amount"
          type="text"
          inputMode="decimal"
          required
          defaultValue={values?.amount}
          placeholder={form.amountPlaceholder}
          className={`${field} tabular-nums`}
        />
      </label>

      <label className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.dateLabel}</span>
        <input
          name="date"
          type="date"
          required
          defaultValue={values?.date}
          className={field}
        />
      </label>

      <label className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.accountLabel}</span>
        <select
          key={values?.accountId ?? ""}
          name="accountId"
          required
          defaultValue={values?.accountId ?? ""}
          onChange={(e) => setAccountId(e.target.value)}
          className={select}
        >
          <option value="" disabled>
            {form.accountPlaceholder}
          </option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.typeLabel}</span>
        <select
          key={values?.type ?? ""}
          name="type"
          required
          defaultValue={values?.type ?? ""}
          className={select}
        >
          <option value="" disabled>
            {form.typePlaceholder}
          </option>
          {EXPENSE_TYPES.map((type) => (
            <option key={type} value={type}>
              {expenseTypes[type]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.categoryLabel}</span>
        <select
          key={values?.categoryId ?? ""}
          name="categoryId"
          defaultValue={values?.categoryId ?? ""}
          className={select}
        >
          <option value="">{noCategory}</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.label}
            </option>
          ))}
        </select>
      </label>

      <label className="col-span-full flex min-w-0 flex-col gap-0.5 sm:gap-1">
        <span className="text-sm font-medium text-ink-muted">{form.notesLabel}</span>
        <textarea
          name="notes"
          rows={2}
          defaultValue={values?.notes}
          placeholder={form.notesPlaceholder}
          className={field}
        />
      </label>

      {canMsi && (
        <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-canvas px-2 py-1 sm:p-2">
          <label className="flex grow basis-32 items-center gap-1.5 text-xs font-medium text-ink sm:text-sm">
            <input
              type="checkbox"
              name="msi"
              defaultChecked={msiEnabled}
              onChange={(e) => setMsiEnabled(e.target.checked)}
              className="size-4 shrink-0 accent-primary"
            />
            {form.msiLabel}
          </label>

          {msiEnabled && (
            <>
              <label className="flex grow basis-32 items-center gap-1.5">
                <span className="text-xs font-medium text-ink-muted sm:text-sm">{form.msiMonthsLabel}</span>
                <input
                  key={msiMonths}
                  name="msiMonths"
                  type="number"
                  min={MSI_MIN_MONTHS}
                  max={MSI_MAX_MONTHS}
                  required
                  defaultValue={msiMonths}
                  className={`${field} max-w-16 shrink-0 tabular-nums sm:max-w-24`}
                />
              </label>
              <p className="w-full text-xs text-ink-faint">{form.msiHint}</p>
            </>
          )}
        </div>
      )}

      <div aria-live="polite" className="col-span-full empty:sr-only">
        {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      </div>

      <button type="submit" disabled={isPending} className={`${buttonPrimary} col-span-full w-full!`}>
        {isPending ? saving : submitLabel}
      </button>
    </form>
  );
}
