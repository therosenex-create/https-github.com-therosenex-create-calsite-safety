import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/fields";
import { BarList, KpiCard, Section } from "@/components/ui";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getReportsOverview } from "@/lib/services/executive";

export default async function ReportsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind !== "CONTRACTOR") redirect("/app");
  const data = await getReportsOverview(actor);
  const worker = actor.role === "WORKER";
  return (
    <div>
      <PageHeader eyebrow={t(locale, "nav.reports")} title={t(locale, "reports.title")} subtitle={t(locale, "reports.intro")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard href="/app/projects" label={t(locale, "dash.projects")} value={data.dash.activeProjects} />
        <KpiCard href="/app/inspections" label={t(locale, "dash.inspectionsDue")} value={data.openInspections} />
        <KpiCard href="/app/incidents" label={t(locale, "dash.incidents")} value={data.dash.openIncidents} />
        <KpiCard href="/app/training" label={t(locale, "dash.trainingExpiring")} value={data.trainingExpiring} />
      </div>
      {!worker ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard href="/app/employees" label={t(locale, "dash.workforce")} value={data.workforceActive} />
          <KpiCard href="/app/check-in" label={t(locale, "dash.checkedIn")} value={data.checkedInNow} />
          <KpiCard href="/app/documents" label={t(locale, "nav.files")} value={data.documents} />
        </div>
      ) : null}
      <Section title={t(locale, "dash.analytics")}>
        <BarList
          empty={t(locale, "dash.analyticsEmpty")}
          rows={[
            { label: t(locale, "dash.projects"), value: data.dash.activeProjects, href: "/app/projects" },
            { label: t(locale, "dash.actions"), value: data.dash.openActions, href: "/app/inspections" },
            { label: t(locale, "dash.incidents"), value: data.dash.openIncidents, href: "/app/incidents" },
            { label: t(locale, "dash.tasks"), value: data.dash.openTasks, href: "/app" },
          ]}
        />
      </Section>
      <Section title={t(locale, "nav.packets")}>
        <p className="text-sm leading-6 text-muted">{t(locale, "packet.intro")}</p>
        <p className="mt-3">
          <Link className="btn" href="/app/packets">
            {t(locale, "nav.packets")}
          </Link>
        </p>
      </Section>
    </div>
  );
}
