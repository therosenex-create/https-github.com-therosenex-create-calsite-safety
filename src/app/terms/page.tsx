import type { Metadata } from "next";
import Link from "next/link";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { PRODUCT_NAME } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { L, privacyEffective, termsSections } from "@/lib/privacy-copy";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  return publicMetadata(
    "Terms",
    "Términos",
    `Terms of use for ${PRODUCT_NAME}. The product keeps company records. It is not a legal opinion or an agency filing.`,
    `Términos de uso de ${PRODUCT_NAME}. El producto guarda registros de la empresa. No es una opinión legal ni una presentación ante una agencia.`,
  );
}

export default async function TermsPage() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "terms.title")}</h1>
        <p className="mt-2 text-sm text-muted">
          {locale === "es" ? "Vigente" : "Effective"} {L(locale, privacyEffective)}
        </p>
        {termsSections.map((section) => (
          <section className="mt-8" id={section.id} key={section.id}>
            <h2 className="font-serif text-2xl text-navy">{L(locale, section.heading)}</h2>
            {section.paragraphs.map((paragraph) => (
              <p className="mt-2 text-sm leading-6" key={paragraph.en}>
                {L(locale, paragraph)}
              </p>
            ))}
          </section>
        ))}
        <p className="mt-8 text-sm">
          <Link className="underline" href="/privacy">
            {t(locale, "privacy.title")}
          </Link>
        </p>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
