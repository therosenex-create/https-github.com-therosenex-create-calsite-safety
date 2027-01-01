import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { TextField } from "@/components/fields";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { isResetTokenUsable } from "@/lib/services/password-reset";
import { getLocale } from "@/lib/session";
import { resetPasswordAction } from "@/server/actions";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await publicMetadata(
    "Choose a new password",
    "Elija una contraseña nueva",
    "Set a new FieldBrim password.",
    "Establezca una contraseña nueva de FieldBrim.",
  );
  return { ...metadata, referrer: "no-referrer", robots: { index: false } };
}

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const locale = await getLocale();
  const usable = await isResetTokenUsable(token);
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-md px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "auth.resetTitle")}</h1>
        {usable ? (
          <div className="card mt-6">
            <ActionForm action={resetPasswordAction} submitLabel={t(locale, "auth.resetSubmit")}>
              <input type="hidden" name="token" value={token} />
              <TextField label={t(locale, "fields.password")} name="password" type="password" autoComplete="new-password" required hint={t(locale, "hints.password")} />
              <TextField label={t(locale, "fields.confirmPassword")} name="confirmPassword" type="password" autoComplete="new-password" required />
            </ActionForm>
          </div>
        ) : (
          <p className="alert mt-6" role="alert">
            {t(locale, "auth.resetExpired")} <Link className="underline" href="/forgot-password">{t(locale, "auth.forgotSubmit")}</Link>
          </p>
        )}
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
