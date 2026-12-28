import type { Plan } from "@/lib/billing/plans";
import { formatPlanPrice } from "@/lib/billing/plans";
import { t, type Locale } from "@/lib/i18n";

export function PlanCard({ plan, locale, current, children }: { plan: Plan; locale: Locale; current?: boolean; children?: React.ReactNode }) {
  return (
    <section className={`card flex flex-col ${current ? "ring-2 ring-champagne" : ""}`} aria-label={plan.name}>
      <p className="eyebrow">{plan.key}</p>
      <h3 className="mt-2 font-serif text-xl text-navy">{plan.name}</h3>
      <p className="mt-1 text-sm text-muted">{plan.tagline}</p>
      <p className="mt-4">
        <span className="text-3xl font-semibold text-navy">{formatPlanPrice(plan.monthlyCents)}</span>
        <span className="text-sm text-muted">{t(locale, "billing.perMonth")}</span>
      </p>
      <p className="text-xs text-muted">
        {formatPlanPrice(plan.annualCents)}
        {t(locale, "billing.perYear")}
      </p>
      <ul className="mt-4 flex-1 space-y-2 text-sm">
        {plan.highlights.map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden="true" className="text-pine">
              ✓
            </span>
            <span>{line}</span>
          </li>
        ))}
      </ul>
      {children ? <div className="mt-5 space-y-2">{children}</div> : null}
    </section>
  );
}
