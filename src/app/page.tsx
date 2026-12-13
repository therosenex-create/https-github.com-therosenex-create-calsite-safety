import Link from "next/link";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export default async function HomePage() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-5xl px-4 py-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber">{t(locale, "tagline")}</p>
        <h1 className="mt-3 max-w-3xl font-serif text-4xl leading-tight text-navy md:text-5xl">{t(locale, "landing.lead")}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted">{t(locale, "landing.for")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn" href="/sign-up">
            {t(locale, "nav.signUp")}
          </Link>
          <Link className="btn-secondary" href="/sign-in">
            {t(locale, "nav.signIn")}
          </Link>
          <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-navy underline" href="/install">
            {t(locale, "landing.install")}
          </Link>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <section className="card border-t-4 border-t-navy">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "pricing.contractors")}</p>
            <h2 className="mt-1 font-serif text-2xl text-navy">{t(locale, "landing.contractorsTitle")}</h2>
            <p className="mt-2 text-sm leading-6">{t(locale, "landing.contractorsBody")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link className="btn" href="/sign-up?type=contractor">
                {t(locale, "pricing.start")}
              </Link>
              {legacyNonSafetyFeaturesEnabled() ? (
                <Link className="btn-secondary" href="/bids">
                  {t(locale, "nav.publicBids")}
                </Link>
              ) : null}
            </div>
          </section>
          <section className="card border-t-4 border-t-pine">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "pricing.agencies")}</p>
            <h2 className="mt-1 font-serif text-2xl text-navy">{t(locale, "landing.agenciesTitle")}</h2>
            <p className="mt-2 text-sm leading-6">{t(locale, "landing.agenciesBody")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link className="btn" href="/sign-up?type=agency">
                {t(locale, "landing.agencyCta")}
              </Link>
              <Link className="btn-secondary" href="/pricing">
                {t(locale, "nav.pricing")}
              </Link>
            </div>
          </section>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className="card">
            <h2 className="font-serif text-2xl text-navy">{t(locale, "landing.does")}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">
              <li>{t(locale, "landing.item1")}</li>
              <li>{t(locale, "landing.item2")}</li>
              <li>{t(locale, "landing.item3")}</li>
              <li>{t(locale, "landing.item4")}</li>
              <li>{t(locale, "landing.item5")}</li>
            </ul>
          </section>
          <section className="card">
            <h2 className="font-serif text-2xl text-navy">{t(locale, "landing.doesNot")}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">
              <li>{t(locale, "landing.not1")}</li>
              <li>{t(locale, "landing.not2")}</li>
              <li>{t(locale, "landing.not3")}</li>
              <li>{t(locale, "landing.not4")}</li>
              <li>{t(locale, "landing.not5")}</li>
            </ul>
          </section>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
