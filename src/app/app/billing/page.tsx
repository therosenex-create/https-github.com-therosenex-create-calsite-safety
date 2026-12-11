import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/fields";
import { PlanCard } from "@/components/plan-card";
import { StatusPill } from "@/components/status-pill";
import { PLANS, plansFor } from "@/lib/billing/plans";
import { billingConfigured } from "@/lib/billing/stripe";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getBillingOverview } from "@/lib/services/billing";
import { formatPacific } from "@/lib/time";
import { billingPortalAction, checkoutAction } from "@/server/platform-actions";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const [actor, locale, params] = await Promise.all([getActor(), getLocale(), searchParams]);
  if (actor.role !== "ADMIN") {
    return (
      <div>
        <PageHeader title={t(locale, "billing.title")} />
        <p className="note">{t(locale, "billing.adminOnly")}</p>
      </div>
    );
  }
  const { subscription, events } = await getBillingOverview(actor);
  const access = actor.access;
  const configured = billingConfigured();
  const currentPlan = PLANS[access.plan];
  return (
    <div>
      <PageHeader title={t(locale, "billing.title")} subtitle={t(locale, "billing.noData")} />
      {params.checkout === "success" ? <p className="note mb-4">{t(locale, "billing.success")}</p> : null}
      {params.checkout === "cancelled" ? <p className="note mb-4">{t(locale, "billing.cancelled")}</p> : null}
      {access.reason === "unenforced" ? (
        <p className="note mb-4">
          {t(locale, "billing.unenforced")}
          {configured ? ` ${t(locale, "billing.unenforcedChoose")}` : ""}
        </p>
      ) : null}
      {!access.writable ? <p className="alert mb-4">{t(locale, "billing.readOnly")}</p> : null}
      {access.reason === "past_due" ? <p className="alert mb-4">{t(locale, "billing.pastDue")}</p> : null}

      <section className="card">
        <h2 className="font-serif text-xl text-navy">{t(locale, "billing.current")}</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted">{t(locale, "billing.current")}</dt>
            <dd className="font-semibold">{currentPlan.name}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "billing.status")}</dt>
            <dd>
              {subscription ? (
                <StatusPill tone={subscription.status === "ACTIVE" ? "ok" : subscription.status === "TRIALING" ? "neutral" : "due"}>
                  {t(locale, `enum.SubscriptionStatus.${subscription.status}`)}
                </StatusPill>
              ) : (
                "—"
              )}
            </dd>
          </div>
          {subscription?.trialEndsAt && subscription.status === "TRIALING" ? (
            <div>
              <dt className="text-xs text-muted">{t(locale, "billing.trialEnds")}</dt>
              <dd>{formatPacific(locale, subscription.trialEndsAt)}</dd>
            </div>
          ) : null}
          {subscription?.currentPeriodEnd ? (
            <div>
              <dt className="text-xs text-muted">{subscription.cancelAtPeriodEnd ? t(locale, "billing.cancels") : t(locale, "billing.renews")}</dt>
              <dd>{formatPacific(locale, subscription.currentPeriodEnd)}</dd>
            </div>
          ) : null}
        </dl>
        {subscription?.stripeCustomerId && configured ? (
          <div className="mt-4">
            <ActionForm action={billingPortalAction} submitLabel={t(locale, "billing.portal")} secondary>
              <span />
            </ActionForm>
          </div>
        ) : null}
      </section>

      {!configured ? <p className="note mt-6">{t(locale, "errors.billing_not_configured")}</p> : null}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {plansFor(actor.orgKind).map((plan) => (
          <PlanCard key={plan.key} plan={plan} locale={locale} current={plan.key === access.plan}>
            {configured ? (
              <>
                <ActionForm action={checkoutAction} submitLabel={`${t(locale, "billing.choose")} · ${t(locale, "billing.monthly")}`}>
                  <input type="hidden" name="plan" value={plan.key} />
                  <input type="hidden" name="interval" value="MONTH" />
                </ActionForm>
                <ActionForm action={checkoutAction} submitLabel={`${t(locale, "billing.choose")} · ${t(locale, "billing.annual")}`} secondary>
                  <input type="hidden" name="plan" value={plan.key} />
                  <input type="hidden" name="interval" value="YEAR" />
                </ActionForm>
              </>
            ) : null}
          </PlanCard>
        ))}
      </div>

      {events.length ? (
        <section className="card mt-8">
          <h2 className="font-serif text-xl text-navy">{t(locale, "billing.events")}</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex justify-between gap-3 py-2">
                <span className="font-mono text-xs">{event.type}</span>
                <span className="text-muted">{formatPacific(locale, event.receivedAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
