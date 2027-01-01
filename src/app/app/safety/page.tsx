import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/fields";
import { KpiCard, QuickAction, Section } from "@/components/ui";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getSafetyCenter } from "@/lib/services/executive";

export default async function SafetyCenterPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind !== "CONTRACTOR") redirect("/app");
  const data = await getSafetyCenter(actor);
  const worker = actor.role === "WORKER";
  return (
    <div>
      <PageHeader eyebrow={t(locale, "nav.safetyCenter")} title={t(locale, "safety.title")} subtitle={t(locale, "safety.intro")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {worker ? (
          <KpiCard href="/app/acknowledge" label={t(locale, "nav.acknowledge")} value={data.pendingAcks} />
        ) : (
          <>
            <KpiCard href="/app/inspections" label={t(locale, "dash.inspectionsDue")} value={data.openInspections} />
            <KpiCard href="/app/inspections" label={t(locale, "dash.actions")} value={data.openActions} />
            <KpiCard href="/app/tailgates" label={t(locale, "tailgate.reviewDue")} value={data.tailgatesDue} />
          </>
        )}
        <KpiCard href="/app/incidents" label={t(locale, "dash.incidents")} value={data.openIncidents} />
      </div>
      <Section title={t(locale, "safety.programs")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <QuickAction href="/app/iipp" label={t(locale, "nav.iipp")} />
          <QuickAction href="/app/heat" label={t(locale, "nav.heat")} hint={`${data.heatPlans}`} />
          <QuickAction href="/app/smoke" label={t(locale, "nav.smoke")} hint={`${data.smokePlans}`} />
          <QuickAction href="/app/regulatory" label={t(locale, "nav.requirements")} />
          <QuickAction href="/app/guidance" label={t(locale, "nav.guidance")} />
          {worker ? null : <QuickAction href="/app/reminders" label={t(locale, "nav.reminders")} />}
          <QuickAction href="/app/sign" label={t(locale, "nav.sign")} />
          <QuickAction href="/app/drafts" label={t(locale, "nav.drafts")} />
        </div>
      </Section>
      <p className="mt-6 text-sm">
        <Link className="font-semibold text-navy underline" href="/app/inspections">
          {t(locale, "nav.inspections")}
        </Link>
      </p>
    </div>
  );
}
