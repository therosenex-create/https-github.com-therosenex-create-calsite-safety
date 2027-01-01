import Image from "next/image";
import Link from "next/link";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata() {
  const metadata = await publicMetadata(
    "FieldBrim",
    "FieldBrim",
    "Your Entire Construction Safety Program. One Platform.",
    "Todo su programa de seguridad en construcción. Una plataforma.",
  );
  return { ...metadata, title: { absolute: "FieldBrim" } };
}

const shots = [
  { file: "dashboard.png", altEn: "Demonstration dashboard", altEs: "Tablero de demostración" },
  { file: "tailgates.png", altEn: "Demonstration tailgate list", altEs: "Lista de charlas de demostración" },
  { file: "inspections.png", altEn: "Demonstration inspections", altEs: "Inspecciones de demostración" },
] as const;

function marketingSrc(locale: "en" | "es", file: string) {
  return locale === "es" ? `/marketing/es/${file}` : `/marketing/${file}`;
}

export default async function HomePage() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content">
        <section className="bg-navy text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-2 lg:py-16">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-brand text-champagne">{t(locale, "tagline")}</p>
              <h1 className="mt-4 max-w-3xl font-serif text-4xl leading-tight md:text-5xl">{t(locale, "landing.lead")}</h1>
              <p className="mt-4 max-w-2xl text-lg text-white/75">{t(locale, "landing.for")}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link className="btn bg-champagne text-navy hover:bg-white" href="/sign-up">
                  {t(locale, "nav.signUp")}
                </Link>
                <Link className="btn-secondary border-white/20 bg-transparent text-white hover:bg-white/10" href="/sign-in">
                  {t(locale, "nav.signIn")}
                </Link>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline" href="/features">
                  {t(locale, "nav.features")}
                </Link>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline" href="/pricing">
                  {t(locale, "nav.pricing")}
                </Link>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline" href="/demo">
                  {t(locale, "nav.demo")}
                </Link>
              </div>
            </div>
            <figure className="overflow-hidden rounded-2xl border border-white/10 bg-navy-800 shadow-lift">
              <Image className="h-auto w-full" src={marketingSrc(locale, "dashboard.png")} alt={locale === "es" ? "Tablero de demostración" : "Demonstration dashboard"} width={1280} height={800} priority />
            </figure>
          </div>
        </section>
        <section className="border-y border-line bg-white/70">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <p className="eyebrow">{t(locale, "nav.features")}</p>
            <h2 className="mt-2 font-serif text-3xl text-navy">{t(locale, "marketing.screenshots")}</h2>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t(locale, "marketing.screenshotsNote")}</p>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {shots.map((shot) => (
                <figure key={shot.file} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                  <Image className="h-auto w-full" src={marketingSrc(locale, shot.file)} alt={locale === "es" ? shot.altEs : shot.altEn} width={1280} height={800} />
                </figure>
              ))}
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="grid gap-4 md:grid-cols-2">
            <section className="card border-t-4 border-t-navy">
              <p className="eyebrow">{t(locale, "pricing.contractors")}</p>
              <h2 className="mt-2 font-serif text-2xl text-navy">{t(locale, "landing.contractorsTitle")}</h2>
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
              <p className="eyebrow">{t(locale, "pricing.agencies")}</p>
              <h2 className="mt-2 font-serif text-2xl text-navy">{t(locale, "landing.agenciesTitle")}</h2>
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
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
