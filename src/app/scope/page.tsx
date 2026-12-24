import type { Metadata } from "next";
import { MarketingPage } from "@/components/marketing-page";
import { t } from "@/lib/i18n";
import { marketingMetadata } from "@/lib/seo";
import { getLocale, getUrlLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/scope",
    title: locale === "es" ? "Lo que FieldBrim hace y lo que no hace" : "What FieldBrim does and doesn't do",
    description:
      locale === "es"
        ? "FieldBrim guarda registros de seguridad. No da una puntuación de cumplimiento ni presenta documentos ante una agencia."
        : "FieldBrim keeps construction safety records. It does not give a compliance score or file with an agency.",
  });
}

export default async function ScopePage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "scope.title")} lead={t(locale, "scope.lead")}>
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
    </MarketingPage>
  );
}
