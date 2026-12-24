import type { Metadata } from "next";
import { ActionForm } from "@/components/action-form";
import { TextArea, TextField } from "@/components/fields";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { PRIVACY_EMAIL, PRODUCT_NAME } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { L, privacyEffective, privacySections } from "@/lib/privacy-copy";
import { marketingMetadata } from "@/lib/seo";
import { getLocale, getUrlLocale } from "@/lib/session";
import { deletionRequestAction } from "@/server/actions";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/privacy",
    title: locale === "es" ? "Privacidad" : "Privacy",
    description: `Privacy policy for ${PRODUCT_NAME}, including account deletion. Contact ${PRIVACY_EMAIL}.`,
  });
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "privacy.title")}</h1>
        <p className="mt-2 text-sm text-muted">
          {locale === "es" ? "Vigente" : "Effective"} {L(locale, privacyEffective)}
        </p>
        {privacySections.map((section) => (
          <section className="mt-8" id={section.id} key={section.id}>
            <h2 className="font-serif text-2xl text-navy">{L(locale, section.heading)}</h2>
            {section.paragraphs.map((paragraph) => (
              <p className="mt-2 text-sm leading-6" key={paragraph.en}>
                {L(locale, paragraph)}
              </p>
            ))}
            {section.id === "deletion" ? (
              <div className="card mt-4">
                <ActionForm action={deletionRequestAction} submitLabel={t(locale, "privacy.requestSubmit")}>
                  <TextField label={t(locale, "fields.name")} name="name" autoComplete="name" required />
                  <TextField label={t(locale, "fields.email")} name="email" type="email" autoComplete="email" required />
                  <TextArea label={t(locale, "privacy.message")} name="message" />
                  <label className="flex min-h-11 items-start gap-3 text-sm">
                    <input className="mt-1" type="checkbox" name="confirmRequest" value="yes" required />
                    <span>{t(locale, "privacy.requestConfirm")}</span>
                  </label>
                  <div className="hidden" aria-hidden="true">
                    <label>
                      Website
                      <input name="website" tabIndex={-1} autoComplete="off" />
                    </label>
                  </div>
                </ActionForm>
                <p className="mt-4 text-sm">
                  <a className="underline" href={`mailto:${PRIVACY_EMAIL}`}>
                    {PRIVACY_EMAIL}
                  </a>
                </p>
              </div>
            ) : null}
          </section>
        ))}
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
