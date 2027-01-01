import Link from "next/link";
import { PlanCard } from "@/components/plan-card";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { TRIAL_DAYS, plansFor } from "@/lib/billing/plans";
import { t } from "@/lib/i18n";
import { publicMetadata } from "@/lib/public-metadata";
import { getLocale } from "@/lib/session";

export async function generateMetadata() {
  return publicMetadata(
    "Pricing",
    "Precios",
    "FieldBrim plans for construction safety records. No compliance score and no agency filing.",
    "Planes de FieldBrim para registros de seguridad en construcción. Sin puntuación de cumplimiento y sin presentación ante una agencia.",
  );
}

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
      <main id="content">
        <section className="bg-navy text-white">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <p className="text-[11px] font-semibold uppercase tracking-brand text-champagne">{t(locale, "brand")}</p>
            <h1 className="mt-3 max-w-3xl font-serif text-4xl md:text-5xl">{t(locale, "pricing.title")}</h1>
            <p className="mt-3 max-w-3xl text-white/75">{t(locale, "pricing.lead")}</p>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-white/70">{t(locale, "pricing.limits")}</p>
            <p className="mt-2 text-sm font-semibold text-champagne">{t(locale, "signup.trial").replace("14", String(TRIAL_DAYS))}</p>
          </div>
        </section>
        <div className="mx-auto max-w-6xl px-4 py-10">
          {sections.map(([kind, label, href]) => (
            <section key={kind} className="mt-10 first:mt-0">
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
        </div>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
