import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/fields";
import { EmptyState, Section } from "@/components/ui";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getFieldReports } from "@/lib/services/executive";
import { formatPacific } from "@/lib/time";

export default async function FieldReportsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind !== "CONTRACTOR") redirect("/app");
  const data = await getFieldReports(actor);
  const empty =
    data.arrivals.length === 0 && data.inspections.length === 0 && data.meetings.length === 0 && data.incidents.length === 0;
  return (
    <div>
      <PageHeader eyebrow={t(locale, "nav.fieldReports")} title={t(locale, "fieldReports.title")} subtitle={t(locale, "fieldReports.intro")} />
      {empty ? <EmptyState title={t(locale, "fieldReports.empty")} body={t(locale, "fieldReports.emptyBody")} /> : null}
      <Section title={t(locale, "nav.attendance")}>
        {data.arrivals.length === 0 ? <EmptyState title={t(locale, "arrival.managerEmpty")} /> : null}
        <ul className="space-y-3">
          {data.arrivals.map((row) => (
            <li key={row.id} className="card">
              <p className="font-semibold text-navy">
                {row.employee.firstName} {row.employee.lastName}
              </p>
              <p className="text-sm text-muted">
                {row.project.name} · {formatPacific(locale, row.checkedInAt)}
                {row.checkedOutAt ? ` → ${formatPacific(locale, row.checkedOutAt)}` : ` · ${t(locale, "arrival.stillIn")}`}
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t(locale, "nav.inspections")}>
        {data.inspections.length === 0 ? <EmptyState title={t(locale, "empty.inspections")} /> : null}
        <ul className="space-y-3">
          {data.inspections.map((inspection) => (
            <li key={inspection.id} className="card">
              <Link className="font-semibold text-navy underline" href={`/app/inspections/${inspection.id}`}>
                {inspection.project.name}
              </Link>
              <p className="text-sm text-muted">
                {formatPacific(locale, inspection.inspectedAt)} · {inspection._count.findings} · {inspection._count.photos} {t(locale, "fieldReports.photos")}
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t(locale, "nav.tailgates")}>
        {data.meetings.length === 0 ? <EmptyState title={t(locale, "worker.noTailgates")} /> : null}
        <ul className="space-y-3">
          {data.meetings.map((meeting) => (
            <li key={meeting.id} className="card">
              <Link className="font-semibold text-navy underline" href={`/app/meetings/${meeting.id}`}>
                {meeting.title}
              </Link>
              <p className="text-sm text-muted">
                {meeting.project?.name ?? "—"} · {meeting._count.attendance} {t(locale, "fieldReports.attendees")}
              </p>
            </li>
          ))}
        </ul>
      </Section>
      <Section title={t(locale, "nav.incidents")}>
        {data.incidents.length === 0 ? <EmptyState title={t(locale, "common.none")} /> : null}
        <ul className="space-y-3">
          {data.incidents.map((incident) => (
            <li key={incident.id} className="card">
              <Link className="font-semibold text-navy underline" href={`/app/incidents/${incident.id}`}>
                {t(locale, `enum.IncidentType.${incident.type}`)}
              </Link>
              <p className="text-sm text-muted">
                {incident.project?.name ?? "—"} · {formatPacific(locale, incident.occurredAt)}
              </p>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
