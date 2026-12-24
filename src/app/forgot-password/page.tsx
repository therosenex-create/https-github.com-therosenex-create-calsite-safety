import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { TextField } from "@/components/fields";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { getLocale } from "@/lib/session";
import { forgotPasswordAction } from "@/server/actions";

export default async function ForgotPasswordPage() {
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-md px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "auth.forgotTitle")}</h1>
        <p className="mt-2 text-sm text-muted">{t(locale, "auth.forgotIntro")}</p>
        <div className="card mt-6">
          <ActionForm action={forgotPasswordAction} submitLabel={t(locale, "auth.forgotSubmit")}>
            <TextField label={t(locale, "fields.email")} name="email" type="email" autoComplete="email" required />
          </ActionForm>
        </div>
        <p className="mt-4 text-sm">
          <Link className="underline" href={withLocalePrefix("/sign-in", locale)}>{t(locale, "auth.backToSignIn")}</Link>
        </p>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
