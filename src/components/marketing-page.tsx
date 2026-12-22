import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import type { Locale } from "@/lib/i18n";

export function MarketingPage({
  locale,
  title,
  lead,
  children,
}: {
  locale: Locale;
  title: string;
  lead: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="bg-white">
        <div className="mx-auto max-w-5xl px-4 py-10">
          <p className="h-1 w-16 bg-orange" aria-hidden="true" />
          <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight text-navy">{title}</h1>
          <p className="mt-4 max-w-3xl text-lg text-muted">{lead}</p>
          <div className="mt-8 space-y-6">{children}</div>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
