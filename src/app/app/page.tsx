import Link from "next/link";
import { AgencyDashboard } from "@/components/agency-dashboard";
import { StatusPill } from "@/components/status-pill";
import { BarList, EmptyState, KpiCard, QuickAction, Section } from "@/components/ui";
import { t } from "@/lib/i18n";
import { formatDateOnly, formatPacific } from "@/lib/time";
import { getActor, getLocale } from "@/lib/session";
import { getExecutiveDashboard, getWorkerHome } from "@/lib/services/executive";

export default async function DashboardPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind === "AGENCY") return <AgencyDashboard actor={actor} locale={locale} />;
  if (actor.role === "WORKER") {
    const { today, acknowledgments, openArrival, training } = await getWorkerHome(actor);
    const waiting = acknowledgments.filter((item) => !item.acknowledged);
    return (
      <div className="mx-auto max-w-lg">
        <p className="eyebrow">{t(locale, "worker.today")}</p>
        <h1 className="mt-2 font-serif text-3xl text-navy">{actor.name}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t(locale, "worker.todayIntro")}</p>
        <section className="mt-6">
          <Link href="/app/check-in" className="btn-field w-full">
            {openArrival ? `${t(locale, "arrival.todayOut")}: ${openArrival.project.name}` : t(locale, "arrival.todayIn")}
          </Link>
        </section>
        <section className="mt-4 grid grid-cols-2 gap-3">
          <Link href="/app/field-reports" className="card flex min-h-20 items-center justify-center text-center text-sm font-semibold text-navy">
            {t(locale, "nav.fieldReports")}
          </Link>
          <Link href="/app/inspections" className="card flex min-h-20 items-center justify-center text-center text-sm font-semibold text-navy">
            {t(locale, "worker.photos")}
          </Link>
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="panel-title">{t(locale, "ack.title")}</h2>
          {waiting.length === 0 ? <EmptyState title={t(locale, "ack.none")} /> : null}
          {waiting.map((item) => (
            <Link
              key={`${item.kind}-${item.recordId}`}
              href={`/app/acknowledge/${item.kind}/${item.recordId}`}
              className="btn-field w-full"
            >
              {t(locale, "ack.open")}: {item.title}
            </Link>
          ))}
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="panel-title">{t(locale, "worker.tailgates")}</h2>
          {today.tailgates.length === 0 ? <EmptyState title={t(locale, "worker.noTailgates")} /> : null}
          {today.tailgates.map((meeting) => (
            <Link
              key={meeting.id}
              href={`/app/meetings/${meeting.id}`}
              className="btn-field w-full"
            >
              {t(locale, "worker.openTailgate")}: {meeting.title}
            </Link>
          ))}
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="panel-title">{t(locale, "worker.inspections")}</h2>
          {today.inspections.length === 0 ? <EmptyState title={t(locale, "worker.noInspections")} /> : null}
          {today.inspections.map((inspection) => (
            <Link
              key={inspection.id}
              href={`/app/inspections/${inspection.id}`}
              className="flex min-h-14 w-full items-center rounded-xl bg-navy px-4 text-lg font-semibold text-white"
            >
              {t(locale, "worker.openInspection")}: {inspection.project.name}
            </Link>
          ))}
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="panel-title">{t(locale, "nav.training")}</h2>
          {training.length === 0 ? <EmptyState title={t(locale, "empty.training")} /> : null}
          {training.map((record) => (
            <Link key={record.id} href={`/app/training/${record.id}`} className="card block">
              <p className="font-semibold text-navy">{record.topic}</p>
              <p className="text-sm text-muted">{formatDateOnly(locale, record.completedOn)}</p>
            </Link>
          ))}
        </section>
        <section className="mt-8">
          <Link href="/app/incidents" className="btn-amber flex min-h-14 w-full text-lg">
            {t(locale, "worker.reportIncident")}
          </Link>
        </section>
      </div>
    );
  }

  const data = await getExecutiveDashboard(actor);
  const { dash, tasks, awaiting } = data;
  const firstName = actor.name.split(" ")[0] || actor.name;
  return (
    <div>
      <section className="overflow-hidden rounded-2xl bg-navy px-5 py-6 text-white shadow-lift md:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-brand text-champagne">{t(locale, "dash.executive")}</p>
        <h1 className="mt-2 font-serif text-3xl md:text-4xl">{t(locale, "dash.welcome").replace("{name}", firstName)}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/75">{t(locale, "dash.intro")}</p>
        <p className="mt-3 text-sm text-white/70">{actor.organizationName} · {t(locale, "dash.queue")}</p>
      </section>
      <p className="mt-4 text-sm">
        <Link className="font-semibold text-navy underline" href="/install">
          {t(locale, "nav.install")}
        </Link>
      </p>
      {dash.imminent > 0 ? <p className="alert mt-4">{t(locale, "emergency")}</p> : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard href="/app/projects" label={t(locale, "dash.projects")} value={dash.activeProjects} />
        <KpiCard href="/app/employees" label={t(locale, "dash.workforce")} value={data.workforceActive} hint={t(locale, "dash.workforceHint")} tone="teal" />
        <KpiCard href="/app/inspections" label={t(locale, "dash.inspectionsDue")} value={data.openInspections} />
        <KpiCard href="/app/inspections" label={t(locale, "dash.actions")} value={dash.openActions} tone="champagne" />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard href="/app/check-in" label={t(locale, "dash.checkedIn")} value={data.checkedInNow} />
        <KpiCard href="/app/incidents" label={t(locale, "dash.incidents")} value={dash.openIncidents} />
        <KpiCard href="/app/training" label={t(locale, "dash.trainingExpiring")} value={data.trainingExpiring} />
        <KpiCard href="/app" label={t(locale, "dash.tasks")} value={dash.openTasks} />
      </div>

      <Section title={t(locale, "dash.quick")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction href="/app/projects" label={t(locale, "nav.projects")} hint={t(locale, "dash.quickProjects")} />
          <QuickAction href="/app/inspections" label={t(locale, "nav.inspections")} hint={t(locale, "dash.quickInspect")} />
          <QuickAction href="/app/tailgates" label={t(locale, "nav.tailgates")} hint={t(locale, "dash.quickTailgate")} />
          <QuickAction href="/app/incidents" label={t(locale, "nav.incidents")} hint={t(locale, "dash.quickIncident")} />
        </div>
      </Section>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <p className="eyebrow">{t(locale, "dash.iipp")}</p>
          <p className="mt-2 font-serif text-3xl text-navy">{t(locale, `enum.IippDisplay.${dash.iipp.state}`)}</p>
          <p className="mt-2 text-sm text-muted">
            {t(locale, "iipp.annual")}: {formatDateOnly(locale, dash.iipp.annualReviewOn)}
          </p>
          <Link className="mt-4 inline-flex text-sm font-semibold text-navy underline" href="/app/iipp">
            {t(locale, "nav.iipp")}
          </Link>
        </section>
        <section className="card">
          <p className="eyebrow">{t(locale, "dash.tailgates")}</p>
          <p className="mt-3 flex flex-wrap gap-2">
            <StatusPill tone="ok">
              {dash.tailgates.onTime} {t(locale, "tailgate.onTime")}
            </StatusPill>
            <StatusPill tone={dash.tailgates.reviewDue > 0 ? "due" : "neutral"}>
              {dash.tailgates.reviewDue} {t(locale, "tailgate.reviewDue")}
            </StatusPill>
          </p>
          <p className="mt-2 text-sm text-muted">{t(locale, "tailgate.workingDays")}</p>
        </section>
      </div>

      <Section title={t(locale, "dash.analytics")}>
        <BarList
          empty={t(locale, "dash.analyticsEmpty")}
          rows={[
            { label: t(locale, "dash.projects"), value: dash.activeProjects, href: "/app/projects" },
            { label: t(locale, "dash.inspectionsDue"), value: data.openInspections, href: "/app/inspections" },
            { label: t(locale, "dash.actions"), value: dash.openActions, href: "/app/inspections" },
            { label: t(locale, "dash.incidents"), value: dash.openIncidents, href: "/app/incidents" },
            { label: t(locale, "dash.overdueActions"), value: data.overdueActions, href: "/app/inspections" },
          ]}
        />
      </Section>

      <Section title={t(locale, "dash.notifications")}>
        <div className="space-y-3">
          {dash.imminent > 0 ? <p className="alert">{t(locale, "emergency")}</p> : null}
          {data.overdueActions > 0 ? (
            <p className="note">
              {data.overdueActions} {t(locale, "dash.overdueActions")}
            </p>
          ) : null}
          {dash.unconfirmed > 0 ? (
            <p className="note">
              {dash.unconfirmed} {t(locale, "dash.unconfirmed")}
            </p>
          ) : null}
          {dash.imminent === 0 && data.overdueActions === 0 && dash.unconfirmed === 0 ? (
            <EmptyState title={t(locale, "dash.noNotifications")} />
          ) : null}
        </div>
      </Section>

      {actor.role === "ADMIN" ? (
        <Section title={t(locale, "kiosk.queue")}>
          <ul className="space-y-2">
            {awaiting.length === 0 ? <EmptyState title={t(locale, "common.none")} /> : null}
            {awaiting.map((request) => (
              <li key={request.id} className="card">
                <Link className="font-semibold text-navy underline" href="/app/sign">{request.title}</Link>
                <p className="text-sm text-muted">{request.recordType}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      <Section title={t(locale, "dash.tasks")}>
        <ul className="space-y-2">
          {tasks.length === 0 ? <EmptyState title={t(locale, "common.none")} /> : null}
          {tasks.map((task) => (
            <li key={task.id} className="card">
              <p className="font-semibold">{task.title}</p>
              <p className="text-sm text-muted">
                {task.project?.name ?? "—"} · {formatDateOnly(locale, task.dueAt)} · {t(locale, `enum.TaskBasis.${task.basis}`)}
              </p>
              <p className="text-sm">{task.basisNote}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t(locale, "dash.activity")}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h3 className="font-semibold text-navy">{t(locale, "dash.meetings")}</h3>
            <ul className="mt-3 space-y-2">
              {dash.meetings.length === 0 ? <li className="text-sm text-muted">{t(locale, "common.none")}</li> : null}
              {dash.meetings.map((meeting) => (
                <li key={meeting.id}>
                  <Link className="font-semibold text-navy underline" href={`/app/meetings/${meeting.id}`}>
                    {meeting.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {formatPacific(locale, meeting.scheduledAt)} · {meeting.project?.name ?? "—"}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3 className="font-semibold text-navy">{t(locale, "nav.inspections")}</h3>
            <ul className="mt-3 space-y-2">
              {data.recentInspections.length === 0 ? <li className="text-sm text-muted">{t(locale, "empty.inspections")}</li> : null}
              {data.recentInspections.map((inspection) => (
                <li key={inspection.id}>
                  <Link className="font-semibold text-navy underline" href={`/app/inspections/${inspection.id}`}>
                    {inspection.project.name}
                  </Link>
                  <p className="text-sm text-muted">{formatPacific(locale, inspection.inspectedAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="card">
            <h3 className="font-semibold text-navy">{t(locale, "dash.training")}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {dash.trainings.length === 0 ? <li className="text-muted">{t(locale, "empty.training")}</li> : null}
              {dash.trainings.map((record) => (
                <li key={record.id}>
                  {record.topic} — {record.employee.firstName} {record.employee.lastName} · {formatDateOnly(locale, record.completedOn)}
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3 className="font-semibold text-navy">{t(locale, "dash.recentArrivals")}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {data.recentArrivals.length === 0 ? <li className="text-muted">{t(locale, "arrival.managerEmpty")}</li> : null}
              {data.recentArrivals.map((row) => (
                <li key={row.id}>
                  {row.employee.firstName} {row.employee.lastName} · {row.project.name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </div>
  );
}
