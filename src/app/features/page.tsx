import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";
import { featureCards } from "@/lib/feature-catalog";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata(
    "Features",
    "Funciones",
    "FieldBrim features for construction safety documentation, inspections, training, tailgates, projects, and compliance records.",
    "Funciones de FieldBrim para documentación de seguridad, inspecciones, capacitación, charlas, proyectos y registros de cumplimiento.",
  );
}

export default async function FeaturesPage() {
  const locale = await getLocale();
  const items = ["features.docs", "features.inspections", "features.training", "features.tailgates", "features.projects", "features.compliance"] as const;
  return (
    <MarketingPage locale={locale} title={t(locale, "features.title")} lead={t(locale, "features.lead")}>
      <ul className="grid gap-4 md:grid-cols-2">
        {featureCards(locale).map((card) => (
          <li key={card.slug} className="card border-t-4 border-t-champagne">
            <h2 className="font-serif text-2xl text-navy">{card.title}</h2>
            <p className="mt-2 text-sm leading-6">{card.summary}</p>
            <Link className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-navy underline" href={`/features/${card.slug}`}>
              {locale === "es" ? "Ver esta función" : "View this feature"}
            </Link>
          </li>
        ))}
      </ul>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((key) => (
          <li key={key} className="card">
            <p className="text-sm leading-6">{t(locale, key)}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-6 text-muted">{t(locale, "footer.guardrail")}</p>
    </MarketingPage>
  );
}
