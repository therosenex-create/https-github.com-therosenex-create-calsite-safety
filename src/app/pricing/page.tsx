import Link from "next/link";
import { PlanCard } from "@/components/plan-card";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { TRIAL_DAYS, plansFor } from "@/lib/billing/plans";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export const metadata = {
  title: "Pricing",
  description: "FieldBrim plans for construction safety records. No compliance score and no agency filing.",
};

export default async function PricingPage() {
  const locale = await getLocale();
  const sections = [
    ["CONTRACTOR", "pricing.contractors", "/sign-up?type=contractor"],
    ["AGENCY", "pricing.agencies", "/sign-up?type=agency"],
  ] as const;
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="max-w-3xl font-serif text-4xl text-navy">{t(locale, "pricing.title")}</h1>
        <p className="mt-3 max-w-3xl text-muted">{t(locale, "pricing.lead")}</p>
        <p className="mt-3 max-w-3xl text-sm leading-6">{t(locale, "pricing.limits")}</p>
        <p className="mt-2 text-sm font-semibold text-pine">{t(locale, "signup.trial").replace("14", String(TRIAL_DAYS))}</p>
        {sections.map(([kind, label, href]) => (
          <section key={kind} className="mt-10">
            <h2 className="font-serif text-2xl text-navy">{t(locale, label)}</h2>
            <div className={`mt-4 grid gap-4 ${kind === "AGENCY" ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
              {plansFor(kind).map((plan) => (
                <PlanCard key={plan.key} plan={plan} locale={locale}>
                  <Link className="btn w-full justify-center" href={href}>
                    {t(locale, "pricing.start")}
                  </Link>
                </PlanCard>
              ))}
            </div>
          </section>
        ))}
        <p className="mt-10 max-w-3xl text-sm leading-6 text-muted">{t(locale, "footer.guardrail")}</p>
        <p className="mt-4 text-xs text-muted">{t(locale, "pricing.note")}</p>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
