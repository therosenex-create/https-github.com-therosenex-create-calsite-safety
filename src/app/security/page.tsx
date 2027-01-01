import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata(
    "Security and Privacy",
    "Seguridad y privacidad",
    "FieldBrim security and privacy notes. This page is not a certification or a SOC 2 report.",
    "Notas de seguridad y privacidad de FieldBrim. Esta página no es una certificación ni un informe SOC 2.",
  );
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
        <Link className="font-semibold text-navy underline" href="/privacy">
          {t(locale, "footer.privacy")}
        </Link>
      </p>
      <p className="text-sm leading-6 text-muted">{t(locale, "footer.guardrail")}</p>
    </MarketingPage>
  );
}
