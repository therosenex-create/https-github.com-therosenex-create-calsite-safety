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
    path: "/help",
    title: locale === "es" ? "Centro de ayuda" : "Help Center",
    description:
      locale === "es"
        ? "Ayuda de FieldBrim para entrar, el idioma, la instalación en el teléfono y los límites del producto."
        : "FieldBrim help for sign-in, language, phone install, and product limits.",
  });
}

export default async function HelpPage() {
  const locale = await getLocale();
  return (
    <MarketingPage locale={locale} title={t(locale, "help.title")} lead={t(locale, "help.lead")}>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "nav.signIn")}</h2>
        <p className="mt-2 text-sm leading-6">{t(locale, "help.signin")}</p>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">EN / ES</h2>
        <p className="mt-2 text-sm leading-6">{t(locale, "help.language")}</p>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "nav.install")}</h2>
        <p className="mt-2 text-sm leading-6">{t(locale, "help.install")}</p>
        <p className="mt-3 text-sm">
          <Link className="font-semibold text-navy underline" href={withLocalePrefix("/install", locale)}>
            {t(locale, "landing.install")}
          </Link>
        </p>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "nav.people")}</h2>
        <p className="mt-2 text-sm leading-6">{t(locale, "help.roles")}</p>
        <p className="mt-2 text-sm leading-6">{t(locale, "help.more")}</p>
      </section>
    </MarketingPage>
  );
}
