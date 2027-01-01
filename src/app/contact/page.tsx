import type { Metadata } from "next";
import Link from "next/link";
import { LeadForm } from "@/components/lead-form";
import { MarketingPage } from "@/components/marketing-page";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata(
    "Contact",
    "Contacto",
    "Contact FieldBrim at info@fieldbrim.com or send a business inquiry.",
    "Contacte a FieldBrim en info@fieldbrim.com o envíe una consulta comercial.",
  );
}

export default async function ContactPage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "contact.title")} lead={t(locale, "contact.lead")}>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "contact.email")}</h2>
        <p className="mt-3 text-lg">
          <a className="font-semibold text-navy underline" href={`mailto:${PRIVACY_EMAIL}`}>
            {PRIVACY_EMAIL}
          </a>
        </p>
        <p className="mt-3 text-sm leading-6">{t(locale, "contact.reply")}</p>
        <p className="mt-3 text-sm leading-6">{t(locale, "contact.deletion")}</p>
        <p className="mt-3 text-sm">
          <Link className="underline" href="/privacy">
            {t(locale, "footer.privacy")}
          </Link>
        </p>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "contact.inquiryTitle")}</h2>
        <div className="mt-4">
          <LeadForm locale={locale} kind="business-inquiry" />
        </div>
      </section>
      <p>
        <Link className="btn" href="/demo">
          {t(locale, "nav.demo")}
        </Link>
      </p>
    </MarketingPage>
  );
}
