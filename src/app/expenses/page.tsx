import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { currentMonthKey, expensePeriods, formatMonth, parseMonthKey, parsePeriod, periodBounds } from "@/lib/date";
import { matchesSearch } from "@/lib/search";
import { getTranslations } from "@/i18n/get-locale";
import { PageContainer, PageTitle } from "@/components/PageContainer";
import { ExpenseFilters } from "@/components/ExpenseFilters";
import { ExpensesTable } from "@/components/ExpensesTable";
import { NewExpenseButton } from "@/components/NewExpenseButton";
import { card } from "@/lib/styles";
import { resolveSort } from "@/lib/sort";
import { requireBook } from "@/lib/session";
import { canWrite } from "@/lib/book-rules";

const SORT_FIELDS = ["date", "description", "account", "category", "type", "amount"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslations();
  return { title: t.expenses.title };
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; dir?: string; q?: string; month?: string; account?: string; category?: string }>;
}) {
  const { book, access } = await requireBook();
  const canEdit = canWrite(access);
  const { locale, t } = await getTranslations();
  const sp = await searchParams;
  const { field, dir } = resolveSort(sp, SORT_FIELDS, "date", "desc");

  // Repeated params (?q=a&q=b) arrive as arrays; treat anything but a string as empty.
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const q = str(sp.q).trim();
  const requestedAccount = str(sp.account);
  const requestedCategory = str(sp.category);
  const currentMonth = currentMonthKey();
  const requestedPeriod = str(sp.month);
  const period = parsePeriod(requestedPeriod) ?? { kind: "month", key: currentMonth };
  const month = period.kind === "month" ? period.key : period.kind === "year" ? String(period.year).padStart(4, "0") : "all";
  const bounds = periodBounds(period);
  const orderBy =
    field === "account"
      ? { account: { name: dir } }
      : field === "category"
        ? { category: { name: dir } }
        : field === "type"
          ? { type: dir }
          : field === "amount"
            ? { amountCents: dir }
            : field === "description"
              ? { description: dir }
              : { date: dir };

  const options = Promise.all([
    prisma.account.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "asc" } }),
    prisma.category.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "asc" } }),
  ]);

  async function loadPeriod() {
    const [accounts, categories] = requestedAccount || requestedCategory ? await options : [[], []];
    const account = accounts.find(({ id }) => id === requestedAccount);
    const category = categories.find(({ id }) => id === requestedCategory);
    const expensesInPeriod = await prisma.expense.findMany({
      where: {
        bookId: book.id,
        accountId: account?.id,
        categoryId: category?.id,
        ...(bounds ? { date: { gte: bounds.start, lt: bounds.endExclusive } } : {}),
      },
      orderBy,
      include: { account: true, category: true },
    });
    return { account, category, expensesInPeriod };
  }

  const [[accounts, categories], expenseDates, { account, category, expensesInPeriod }] = await Promise.all([
    options,
    prisma.expense.findMany({
      where: { bookId: book.id },
      select: { date: true, accountId: true, categoryId: true },
    }),
    loadPeriod(),
  ]);

  const hasExpenses = expenseDates.length > 0;
  const periods = expensePeriods(
    expenseDates
      .filter(({ accountId, categoryId }) => (!account || accountId === account.id) && (!category || categoryId === category.id))
      .map((expense) => expense.date),
    currentMonth,
    month,
  ).map(({ year, months }) => ({
    year,
    label: String(Number(year)),
    yearLabel: t.expenses.periodYear(Number(year)),
    months: months.map((key) => ({ value: key, label: formatMonth(parseMonthKey(key)!, locale) })),
  }));

  // ponytail: filters in memory because Postgres can't ignore accents without raw SQL; the list
  // is already unpaginated. Move to a normalized column if a household ever outgrows this.
  const expenses = q
    ? expensesInPeriod.filter((expense) =>
        matchesSearch(q, [expense.description, expense.category?.name, expense.account.name]),
      )
    : expensesInPeriod;

  const accountOptions = accounts.map((account) => ({
    id: account.id,
    label: `${account.name} (${account.type})`,
    cutoffDay: account.cutoffDay,
  }));
  const categoryOptions = categories.map((category) => ({
    id: category.id,
    label: category.name,
  }));

  const expenseRows = expenses.map((expense) => ({
    ...expense,
    confirmMessage: t.expenses.confirmDelete(expense.description),
  }));

  const tableCopy = {
    caption: t.expenses.title,
    selection: t.expenses.selection,
    actionsLabel: t.common.actions,
    tableDate: t.expenses.tableDate,
    tableDescription: t.expenses.tableDescription,
    tableAccount: t.expenses.tableAccount,
    tableCategory: t.expenses.tableCategory,
    tableType: t.expenses.tableType,
    tableAmount: t.expenses.tableAmount,
    noCategory: t.expenses.noCategory,
    noType: t.expenses.noType,
    msiBadge: t.expenses.msiBadge,
    msiInstallmentLocked: t.expenses.errors.msiInstallmentLocked,
    editLabel: t.common.edit,
    deleteLabel: t.common.delete,
    deletingLabel: t.common.deleting,
    cancelLabel: t.common.cancel,
    closeLabel: t.common.close,
    editTitle: t.expenses.editTitle,
    editSubmit: t.expenses.editSubmit,
    savingLabel: t.common.saving,
    form: t.expenses.form,
    expenseTypes: t.expenseTypes,
  };

  return (
    <PageContainer
      title={<PageTitle>{t.expenses.title}</PageTitle>}
      actions={
        <NewExpenseButton
          canEdit={canEdit}
          accounts={accountOptions}
          categories={categoryOptions}
          copy={{
            newButton: t.expenses.newButton,
            newTitle: t.expenses.newTitle,
            needsAccount: t.expenses.needsAccount,
            createAccountLink: t.expenses.createAccountLink,
            createSubmit: t.expenses.createSubmit,
            noCategory: t.expenses.noCategory,
            saving: t.common.saving,
            closeLabel: t.common.close,
            form: t.expenses.form,
            expenseTypes: t.expenseTypes,
          }}
        />
      }
    >
      {hasExpenses && (
        <ExpenseFilters
          q={q}
          month={month}
          currentMonth={currentMonth}
          periodAll={t.expenses.periodAll}
          periods={periods}
          sort={field}
          dir={dir}
          account={account && { id: account.id, name: account.name, label: t.expenses.tableAccount }}
          category={category && { id: category.id, name: category.name, label: t.expenses.tableCategory }}
          t={t.expenses.filters}
        />
      )}

      {expenses.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {q || !hasExpenses ? t.expenses.noResults : period.kind === "all"
            ? t.expenses.noExpensesAll
            : t.expenses.noExpensesMonth(period.kind === "year" ? String(period.year) : formatMonth(bounds!.start, locale))}
        </p>
      ) : (
        <div className={card}>
          <ExpensesTable
            canEdit={canEdit}
            expenses={expenseRows}
            accounts={accountOptions}
            categories={categoryOptions}
            locale={locale}
            copy={tableCopy}
            sort={field}
            dir={dir}
            query={{ q, month, account: account?.id, category: category?.id }}
          />
        </div>
      )}
    </PageContainer>
  );
}
