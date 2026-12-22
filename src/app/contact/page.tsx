import type { Metadata } from "next";
import Link from "next/link";
import { MarketingPage } from "@/components/marketing-page";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact FieldBrim at the published privacy and support address.",
};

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
        <p className="mt-3 text-sm leading-6">{t(locale, "contact.deletion")}</p>
        <p className="mt-3 text-sm">
          <Link className="underline" href="/privacy">
            {t(locale, "footer.privacy")}
          </Link>
        </p>
      </section>
    </MarketingPage>
  );
}
