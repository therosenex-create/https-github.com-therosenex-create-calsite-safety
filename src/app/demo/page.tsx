import type { Metadata } from "next";
import { LeadForm } from "@/components/lead-form";
import { MarketingPage } from "@/components/marketing-page";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata(
    "Book a demo",
    "Pedir una demostración",
    "Request a FieldBrim demo for construction safety records. We reply within one business day.",
    "Solicite una demostración de FieldBrim para registros de seguridad en construcción. Respondemos en un día hábil.",
  );
}

export default async function DemoPage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "demo.title")} lead={t(locale, "demo.lead")}>
      <p className="text-sm leading-6">{t(locale, "contact.reply")}</p>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "contact.demoTitle")}</h2>
        <div className="mt-4">
          <LeadForm locale={locale} kind="demo-request" />
        </div>
      </section>
      <p className="text-sm">
        {locale === "es" ? "También puede escribir a " : "You can also email "}
        <a className="font-semibold text-navy underline" href={`mailto:${PRIVACY_EMAIL}`}>
          {PRIVACY_EMAIL}
        </a>
        .
      </p>
    </MarketingPage>
  );
}
