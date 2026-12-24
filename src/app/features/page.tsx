import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";
import { featureCards } from "@/lib/feature-catalog";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { marketingMetadata } from "@/lib/seo";
import { getLocale, getUrlLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/features",
    title: locale === "es" ? "Funciones de seguridad en construcción" : "Construction safety software features",
    description:
      locale === "es"
        ? "Funciones de FieldBrim para charlas, IIPP, inspecciones, capacitación, incidentes y monitoreo con consentimiento."
        : "FieldBrim features for tailgates, IIPP records, inspections, training, incidents, and consent-based organization monitoring.",
  });
}

export default async function FeaturesPage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "features.title")} lead={t(locale, "features.lead")}>
      <ul className="grid gap-4 md:grid-cols-2">
        {featureCards(locale).map((card) => (
          <li key={card.slug} className="card border-t-4 border-t-orange">
            <h2 className="font-serif text-2xl text-navy">{card.title}</h2>
            <p className="mt-2 text-sm leading-6">{card.summary}</p>
            <Link className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-navy underline" href={withLocalePrefix(`/features/${card.slug}`, locale)}>
              {locale === "es" ? "Ver esta función" : "View this feature"}
            </Link>
          </li>
        ))}
      </ul>
    </MarketingPage>
  );
}
