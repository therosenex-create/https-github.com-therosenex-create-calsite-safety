import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ActionForm } from "@/components/action-form";
import { TextField } from "@/components/fields";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { getLocale } from "@/lib/session";
import { signInAction } from "@/server/actions";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to a FieldBrim company workspace.",
  robots: { index: false, follow: false },
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ revoked?: string; reset?: string; deleted?: string }> }) {
  const params = await searchParams;
  const session = await auth();
  if (session?.user && params.revoked !== "1" && params.deleted !== "1") redirect("/app");
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-md px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "nav.signIn")}</h1>
        {params.revoked === "1" ? <p className="note mt-4">{t(locale, "security.revoked")}</p> : null}
        {params.deleted === "1" ? <p className="note mt-4">{t(locale, "privacy.deleted")}</p> : null}
        {params.reset === "1" ? <p className="note mt-4">{t(locale, "auth.resetDone")}</p> : null}
        <p className="mt-3 text-sm">
          <Link className="underline" href={withLocalePrefix("/privacy", locale)}>{t(locale, "privacy.title")}</Link>
        </p>
        {process.env.DEMO_LOGIN_HINT === "true" ? <p className="note mt-4">{t(locale, "common.demoHint")}</p> : null}
        <div className="card mt-6">
          <ActionForm action={signInAction} submitLabel={t(locale, "nav.signIn")}>
            <TextField label={t(locale, "fields.email")} name="email" type="email" autoComplete="email" required />
            <TextField label={t(locale, "fields.password")} name="password" type="password" autoComplete="current-password" required />
            <TextField label={t(locale, "auth.totp")} name="totp" autoComplete="one-time-code" hint={t(locale, "auth.totpHint")} />
          </ActionForm>
          <p className="mt-4 text-sm">
            <Link className="underline" href={withLocalePrefix("/forgot-password", locale)}>{t(locale, "auth.forgotLink")}</Link>
          </p>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
