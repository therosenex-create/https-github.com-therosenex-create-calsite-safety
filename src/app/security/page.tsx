import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";
import { t } from "@/lib/i18n";
import { marketingMetadata } from "@/lib/seo";
import { withLocalePrefix } from "@/lib/locale-path";
import { getLocale, getUrlLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/security",
    title: locale === "es" ? "Seguridad y privacidad" : "Security and Privacy",
    description:
      locale === "es"
        ? "Notas de seguridad y privacidad de FieldBrim. Esta página no es una certificación ni un informe SOC 2."
        : "FieldBrim security and privacy notes. This page is not a certification or a SOC 2 report.",
  });
}

export default async function SecurityPage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "security.title")} lead={t(locale, "security.lead")}>
      <ul className="space-y-4">
        <li className="card text-sm leading-6">{t(locale, "security.https")}</li>
        <li className="card text-sm leading-6">{t(locale, "security.tenant")}</li>
        <li className="card text-sm leading-6">{t(locale, "security.audit")}</li>
        <li className="card text-sm leading-6">{t(locale, "security.privacy")}</li>
      </ul>
      <p className="text-sm">
        <Link className="font-semibold text-navy underline" href={withLocalePrefix("/privacy", locale)}>
          {t(locale, "footer.privacy")}
        </Link>
      </p>
      <p className="text-sm leading-6 text-muted">{t(locale, "footer.guardrail")}</p>
    </MarketingPage>
  );
}
