import { PageContainer, PageTitle } from "@/components/PageContainer";
import { getTranslations } from "@/i18n/get-locale";
import { appUrl } from "@/lib/app-url";
import { canWrite } from "@/lib/book-rules";
import { formatMexicoDate } from "@/lib/date";
import { prisma } from "@/lib/prisma";
import { requireBook } from "@/lib/session";
import { card } from "@/lib/styles";
import { KeyControls } from "./KeyControls";

export default async function ShortcutPage() {
  const { user, book, access } = await requireBook();
  const { locale, t } = await getTranslations();
  const copy = t.shortcut;
  const key = await prisma.quickAddKey.findUnique({
    where: { userId: user.id },
    select: { book: { select: { name: true } }, createdAt: true, lastUsedAt: true },
  });
  const base = appUrl();

  return (
    <PageContainer title={<PageTitle>{t.nav.shortcut}</PageTitle>}>
      <section className={`${card} space-y-4 p-5 text-sm`}>
        <h2 className="text-lg font-semibold">{copy.key}</h2>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-ink-muted">{t.books.activeBook}</dt><dd className="break-words">{book.name}</dd></div>
          {key && <>
            <div><dt className="text-ink-muted">{copy.target}</dt><dd className="break-words">{key.book.name}</dd></div>
            <div><dt className="text-ink-muted">{copy.created}</dt><dd>{formatMexicoDate(key.createdAt, locale)}</dd></div>
            <div><dt className="text-ink-muted">{copy.used}</dt><dd>{key.lastUsedAt ? formatMexicoDate(key.lastUsedAt, locale) : copy.never}</dd></div>
          </>}
        </dl>
        {!key && <p>{copy.none}</p>}
        <KeyControls key={book.id} writable={canWrite(access)} hasKey={!!key} copy={copy} common={t.common} />
        <p className="font-medium">{copy.warning}</p>
      </section>
      <section className={`${card} space-y-4 p-5 text-sm`}>
        <h2 className="text-lg font-semibold">{copy.setup}</h2>
        <p>{copy.endpoint}<code className="mt-1 block select-all break-all rounded-lg bg-canvas p-3">{base ? new URL("/api/quick-expense", base).href : copy.unavailable}</code></p>
        <ol className="max-w-prose list-decimal space-y-3 pl-5 leading-relaxed marker:font-semibold">
          {copy.steps.map((step) => <li key={step} className="pl-1">{step}</li>)}
        </ol>
      </section>
    </PageContainer>
  );
}
