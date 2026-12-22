import type { Metadata } from "next";
import { MarketingPage } from "@/components/marketing-page";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export const metadata: Metadata = {
  title: "Features",
  description: "FieldBrim features for construction safety documentation, inspections, training, tailgates, projects, and compliance records.",
};

export default async function FeaturesPage() {
  const locale = await getLocale();
  const items = ["features.docs", "features.inspections", "features.training", "features.tailgates", "features.projects", "features.compliance"] as const;
  return (
    <MarketingPage locale={locale} title={t(locale, "features.title")} lead={t(locale, "features.lead")}>
      <ul className="grid gap-4 md:grid-cols-2">
        {items.map((key) => (
          <li key={key} className="card border-t-4 border-t-orange">
            <p className="text-sm leading-6">{t(locale, key)}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-6 text-muted">{t(locale, "footer.guardrail")}</p>
    </MarketingPage>
  );
}
