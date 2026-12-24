import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { featureCards } from "@/lib/feature-catalog";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { HOME_TITLE, HOME_TITLE_ES, marketingMetadata, softwareJsonLd } from "@/lib/seo";
import { getLocale, getUrlLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/",
    title: locale === "es" ? HOME_TITLE_ES : HOME_TITLE,
    description:
      locale === "es"
        ? "FieldBrim es software de seguridad en construcción para contratistas de California. Charlas, IIPP, inspecciones, capacitación e incidentes en un solo espacio."
        : "FieldBrim is construction safety software for California contractors. Keep tailgates, IIPP records, inspections, training, and incidents in one workspace.",
    absoluteTitle: true,
  });
}

export default async function HomePage() {
  const locale = await getLocale();
  const href = (path: string) => withLocalePrefix(path, locale);
  const shot = (file: string) => (locale === "es" ? `/marketing/product/es/${file}` : `/marketing/product/${file}`);
  const phones = [
    { src: shot("phone-dashboard.png"), alt: locale === "es" ? "Cola de trabajo de FieldBrim en un teléfono" : "FieldBrim work queue on a phone" },
    { src: shot("phone-tailgates.png"), alt: locale === "es" ? "Registro de charla y asistencia en un teléfono" : "Tailgate attendance record on a phone" },
    { src: shot("phone-inspections.png"), alt: locale === "es" ? "Inspección de obra en un teléfono" : "Jobsite inspection on a phone" },
  ];
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <JsonLd data={softwareJsonLd()} />
      <main id="content" className="bg-white">
        <section className="bg-navy text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 lg:grid-cols-2 lg:gap-10 lg:py-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-orange md:text-sm">{t(locale, "tagline")}</p>
              <h1 className="mt-3 max-w-xl font-serif text-3xl leading-tight md:mt-4 md:text-5xl">{t(locale, "landing.lead")}</h1>
              <p className="mt-3 max-w-xl text-base text-white/80 md:mt-4 md:text-lg">{t(locale, "landing.for")}</p>
              <div className="mt-5 flex flex-wrap gap-3 md:mt-8">
                <Link className="btn bg-orange hover:bg-orange-deep" href={href("/demo")}>
                  {t(locale, "landing.demo")}
                </Link>
                <Link className="btn bg-white text-navy hover:bg-sand" href={href("/sign-up")}>
                  {t(locale, "landing.trial")}
                </Link>
                <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-white underline" href={href("/pricing")}>
                  {t(locale, "nav.pricing")}
                </Link>
              </div>
              <p className="mt-3 text-sm text-white/70">{t(locale, "signup.trial")}</p>
            </div>
            <div className="lg:hidden">
              <figure className="mx-auto max-w-[240px] overflow-hidden rounded-[1.6rem] border border-white/15 bg-navy-800 shadow-card md:max-w-[280px]">
                <Image className="h-auto w-full object-cover object-top" src={phones[0].src} alt={phones[0].alt} width={390} height={844} priority />
              </figure>
            </div>
            <div className="hidden grid-cols-3 gap-3 lg:grid">
              {phones.map((phone, index) => (
                <figure key={phone.src} className="overflow-hidden rounded-[1.6rem] border border-white/15 bg-navy-800 shadow-card">
                  <Image className="h-auto w-full" src={phone.src} alt={phone.alt} width={390} height={844} priority={index === 0} />
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-line bg-sand">
          <div className="mx-auto max-w-6xl px-4 py-10">
            <h2 className="font-serif text-2xl text-navy">{t(locale, "landing.caTitle")}</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(["landing.ca1", "landing.ca2", "landing.ca3", "landing.ca4"] as const).map((key) => (
                <li key={key} className="card text-sm leading-6">
                  {t(locale, key)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="font-serif text-3xl text-navy">{t(locale, "landing.how")}</h2>
          <ol className="mt-6 grid gap-4 md:grid-cols-3">
            {(["landing.how1", "landing.how2", "landing.how3"] as const).map((key, index) => (
              <li key={key} className="card">
                <p className="text-sm font-semibold text-orange-deep">{index + 1}</p>
                <p className="mt-2 text-sm leading-6">{t(locale, key)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-sand">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-serif text-3xl text-navy">{t(locale, "features.title")}</h2>
              <Link className="text-sm font-semibold text-navy underline" href={href("/features")}>
                {t(locale, "nav.features")}
              </Link>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featureCards(locale).map((card) => (
                <li key={card.slug} className="card border-t-4 border-t-orange">
                  <h3 className="font-serif text-xl text-navy">{card.title}</h3>
                  <p className="mt-2 text-sm leading-6">{card.summary}</p>
                  <Link className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-navy underline" href={href(`/features/${card.slug}`)}>
                    {card.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 md:grid-cols-2">
          <article className="card border-t-4 border-t-navy">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "pricing.contractors")}</p>
            <h2 className="mt-1 font-serif text-2xl text-navy">{t(locale, "landing.contractorsTitle")}</h2>
            <p className="mt-2 text-sm leading-6">{t(locale, "landing.contractorsBody")}</p>
            <Link className="btn mt-4" href={href("/sign-up?type=contractor")}>
              {t(locale, "pricing.start")}
            </Link>
          </article>
          <article className="card border-t-4 border-t-pine">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "pricing.agencies")}</p>
            <h2 className="mt-1 font-serif text-2xl text-navy">{t(locale, "landing.agenciesTitle")}</h2>
            <p className="mt-2 text-sm leading-6">{t(locale, "landing.agenciesBody")}</p>
            <Link className="btn mt-4" href={href("/sign-up?type=agency")}>
              {t(locale, "landing.agencyCta")}
            </Link>
          </article>
        </section>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
