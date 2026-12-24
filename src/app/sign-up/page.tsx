import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ActionForm } from "@/components/action-form";
import { EnumOptions, SelectField, TextField } from "@/components/fields";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { getLocale } from "@/lib/session";
import { signUpAction } from "@/server/actions";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a company",
  description: "Create a FieldBrim contractor or organization workspace. 14-day trial, no card required.",
  robots: { index: false, follow: false },
};

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const defaultType = type === "agency" ? "AGENCY" : "CONTRACTOR";
  const session = await auth();
  if (session?.user) redirect("/app");
  const locale = await getLocale();
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-md px-4 py-10">
        <h1 className="font-serif text-3xl text-navy">{t(locale, "nav.signUp")}</h1>
        <p className="mt-2 text-sm text-muted">{t(locale, "signup.trial")}</p>
        <p className="mt-3 text-sm">
          <Link className="underline" href={withLocalePrefix("/privacy", locale)}>{t(locale, "privacy.title")}</Link>
        </p>
        <div className="card mt-6">
          <ActionForm action={signUpAction} submitLabel={t(locale, "nav.signUp")}>
            <SelectField label={t(locale, "signup.accountType")} name="accountType" defaultValue={defaultType}>
              <option value="CONTRACTOR">{t(locale, "signup.contractor")}</option>
              <option value="AGENCY">{t(locale, "signup.agency")}</option>
            </SelectField>
            {legacyNonSafetyFeaturesEnabled() ? (
              <SelectField label={t(locale, "signup.agencyType")} name="agencyType" defaultValue="">
                <option value="">—</option>
                <EnumOptions locale={locale} group="OwnerType" values={["PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT"]} />
              </SelectField>
            ) : null}
            <TextField label={t(locale, "fields.companyName")} name="companyName" required />
            <TextField label={t(locale, "fields.name")} name="name" autoComplete="name" required />
            <TextField label={t(locale, "fields.email")} name="email" type="email" autoComplete="email" required />
            <TextField label={t(locale, "fields.password")} name="password" type="password" autoComplete="new-password" required hint={t(locale, "hints.password")} />
            <TextField label={t(locale, "fields.confirmPassword")} name="confirmPassword" type="password" autoComplete="new-password" required />
          </ActionForm>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
