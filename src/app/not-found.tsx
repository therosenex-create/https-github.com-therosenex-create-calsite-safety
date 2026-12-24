import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { getLocale } from "@/lib/session";

export const metadata: Metadata = {
  title: "Page not found",
  description: "That FieldBrim page is not available. Return to the construction safety software homepage, features, or contact.",
  robots: { index: false, follow: true },
};

export default async function NotFound() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-lg px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-orange-deep">FieldBrim</p>
        <h1 className="mt-3 font-serif text-3xl text-navy">{t(locale, "notFound.title")}</h1>
        <p className="mt-3 text-sm leading-6 text-muted">{t(locale, "notFound.body")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn" href={withLocalePrefix("/", locale)}>
            {t(locale, "notFound.home")}
          </Link>
          <Link className="btn-secondary" href={withLocalePrefix("/features", locale)}>
            {t(locale, "nav.features")}
          </Link>
          <Link className="btn-secondary" href={withLocalePrefix("/contact", locale)}>
            {t(locale, "nav.contact")}
          </Link>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
