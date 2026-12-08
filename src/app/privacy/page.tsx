import Link from "next/link";
import { PublicHeader, SkipLink } from "@/components/shell";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const [locale, params] = await Promise.all([getLocale(), searchParams]);
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "privacy.title")}</h1>
        <p className="mt-3 text-sm leading-6">{t(locale, "privacy.lead")}</p>
        {params.deleted === "1" ? <p className="note mt-4">{t(locale, "privacy.deleted")}</p> : null}
        <section className="mt-8">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "privacy.collectTitle")}</h2>
          <p className="mt-2 text-sm leading-6">{t(locale, "privacy.collect")}</p>
        </section>
        <section className="mt-6">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "privacy.whoTitle")}</h2>
          <p className="mt-2 text-sm leading-6">{t(locale, "privacy.who")}</p>
        </section>
        <section className="mt-6">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "privacy.keepTitle")}</h2>
          <p className="mt-2 text-sm leading-6">{t(locale, "privacy.keep")}</p>
        </section>
        <section className="mt-6" id="deletion">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "privacy.deleteTitle")}</h2>
          <p className="mt-2 text-sm leading-6">{t(locale, "privacy.delete")}</p>
          <p className="mt-3 text-sm">
            <Link className="underline" href="/sign-in">{t(locale, "nav.signIn")}</Link>
          </p>
        </section>
      </main>
    </>
  );
}
