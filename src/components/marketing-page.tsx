import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { t, type Locale } from "@/lib/i18n";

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
      <main id="content">
        <div className="bg-navy text-white">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <p className="text-[11px] font-semibold uppercase tracking-brand text-champagne">{t(locale, "brand")}</p>
            <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight md:text-5xl">{title}</h1>
            <p className="mt-4 max-w-3xl text-lg text-white/75">{lead}</p>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-10">
          <div className="space-y-6">{children}</div>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
