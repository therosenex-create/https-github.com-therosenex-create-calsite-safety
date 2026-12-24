import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { PlanCard } from "@/components/plan-card";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { PLANS, TRIAL_DAYS, formatPlanPrice, plansFor } from "@/lib/billing/plans";
import { t } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";
import { marketingMetadata, offerJsonLd } from "@/lib/seo";
import { getLocale, getUrlLocale } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getUrlLocale();
  return marketingMetadata({
    locale,
    path: "/pricing",
    title: locale === "es" ? "Precios" : "Pricing",
    description:
      locale === "es"
        ? "Planes públicos de FieldBrim para registros de seguridad en construcción. Prueba de 14 días, sin tarjeta."
        : "Public FieldBrim plans for construction safety records. 14-day trial, no card required.",
  });
}

export default async function PricingPage() {
  const locale = await getLocale();
  const sections = [
    ["CONTRACTOR", "pricing.contractors", withLocalePrefix("/sign-up?type=contractor", locale)],
    ["AGENCY", "pricing.agencies", withLocalePrefix("/sign-up?type=agency", locale)],
  ] as const;
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <JsonLd
        data={offerJsonLd(
          Object.values(PLANS).map((plan) => ({
            name: plan.name,
            price: String(plan.monthlyCents / 100),
            description: `${plan.tagline}. ${formatPlanPrice(plan.monthlyCents)} per month.`,
          })),
        )}
      />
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
