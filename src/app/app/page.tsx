import Link from "next/link";
import { AgencyDashboard } from "@/components/agency-dashboard";
import { StatusPill } from "@/components/status-pill";
import { t } from "@/lib/i18n";
import { formatDateOnly, formatPacific } from "@/lib/time";
import { getActor, getLocale } from "@/lib/session";
import { getDashboard, getWorkerToday, listOpenTasks } from "@/lib/services/work";
import { listAwaitingSignatures } from "@/lib/services/crew-sign";
import { listPendingAcknowledgments } from "@/lib/services/acknowledgments";
import { getOwnOpenArrival } from "@/lib/services/arrivals";

export default async function DashboardPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind === "AGENCY") return <AgencyDashboard actor={actor} locale={locale} />;
  if (actor.role === "WORKER") {
    const [today, acknowledgments, openArrival] = await Promise.all([
      getWorkerToday(actor),
      listPendingAcknowledgments(actor),
      getOwnOpenArrival(actor),
    ]);
    const waiting = acknowledgments.filter((item) => !item.acknowledged);
    return (
      <div>
        <h1 className="font-serif text-3xl text-navy">{t(locale, "worker.today")}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "worker.todayIntro")}</p>
        <section className="mt-6">
          <Link
            href="/app/check-in"
            className="flex min-h-14 w-full items-center justify-center rounded-md bg-navy px-4 text-lg font-semibold text-white"
          >
            {openArrival ? `${t(locale, "arrival.todayOut")}: ${openArrival.project.name}` : t(locale, "arrival.todayIn")}
          </Link>
        </section>
        <section className="mt-6 space-y-3">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "ack.title")}</h2>
          {waiting.length === 0 ? <p className="text-sm text-muted">{t(locale, "ack.none")}</p> : null}
          {waiting.map((item) => (
            <Link
              key={`${item.kind}-${item.recordId}`}
              href={`/app/acknowledge/${item.kind}/${item.recordId}`}
              className="flex min-h-14 w-full items-center rounded-md bg-navy px-4 text-lg font-semibold text-white"
            >
              {t(locale, "ack.open")}: {item.title}
            </Link>
          ))}
        </section>
        <section className="mt-6 space-y-3">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "worker.tailgates")}</h2>
          {today.tailgates.length === 0 ? <p className="text-sm text-muted">{t(locale, "worker.noTailgates")}</p> : null}
          {today.tailgates.map((meeting) => (
            <Link
              key={meeting.id}
              href={`/app/meetings/${meeting.id}`}
              className="flex min-h-14 w-full items-center rounded-md bg-navy px-4 text-lg font-semibold text-white"
            >
              {t(locale, "worker.openTailgate")}: {meeting.title}
            </Link>
          ))}
        </section>
        <section className="mt-8 space-y-3">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "worker.inspections")}</h2>
          {today.inspections.length === 0 ? <p className="text-sm text-muted">{t(locale, "worker.noInspections")}</p> : null}
          {today.inspections.map((inspection) => (
            <Link
              key={inspection.id}
              href={`/app/inspections/${inspection.id}`}
              className="flex min-h-14 w-full items-center rounded-md bg-navy px-4 text-lg font-semibold text-white"
            >
              {t(locale, "worker.openInspection")}: {inspection.project.name}
            </Link>
          ))}
        </section>
        <section className="mt-8">
          <Link
            href="/app/incidents"
            className="flex min-h-14 w-full items-center justify-center rounded-md bg-amber px-4 text-lg font-semibold text-white"
          >
            {t(locale, "worker.reportIncident")}
          </Link>
        </section>
      </div>
    );
  }
  const [dash, tasks, awaiting] = await Promise.all([getDashboard(actor), listOpenTasks(actor), listAwaitingSignatures(actor)]);
  const cards = [
    [dash.activeProjects, "dash.projects", "/app/projects"],
    [dash.unconfirmed, "dash.unconfirmed", "/app/projects"],
    [dash.openActions, "dash.actions", "/app/inspections"],
    [dash.imminent, "dash.imminent", "/app/inspections"],
    [dash.openIncidents, "dash.incidents", "/app/incidents"],
    [dash.openTasks, "dash.tasks", "/app"],
  ] as const;
  return (
    <div>
      <h1 className="font-serif text-3xl text-navy">{t(locale, "dash.queue")}</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "common.score")}</p>
      <p className="mt-3 text-sm">
        <Link className="font-semibold text-navy underline" href="/install">
          {t(locale, "nav.install")}
        </Link>
      </p>
      {dash.imminent > 0 ? <p className="alert mt-4">{t(locale, "emergency")}</p> : null}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([count, key, href]) => (
          <Link key={key} href={href} className="card block">
            <p className="text-3xl font-semibold text-navy">{count}</p>
            <p className="mt-1 text-sm text-muted">{t(locale, key)}</p>
          </Link>
        ))}
        <Link href="/app/iipp" className="card block">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "dash.iipp")}</p>
          <p className="mt-2 text-2xl font-semibold text-navy">{t(locale, `enum.IippDisplay.${dash.iipp.state}`)}</p>
          <p className="mt-1 text-sm text-muted">
            {t(locale, "iipp.annual")}: {formatDateOnly(locale, dash.iipp.annualReviewOn)}
          </p>
        </Link>
        <Link href="/app/tailgates" className="card block">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "dash.tailgates")}</p>
          <p className="mt-2 flex flex-wrap gap-2">
            <StatusPill tone="ok">
              {dash.tailgates.onTime} {t(locale, "tailgate.onTime")}
            </StatusPill>
            <StatusPill tone={dash.tailgates.reviewDue > 0 ? "due" : "neutral"}>
              {dash.tailgates.reviewDue} {t(locale, "tailgate.reviewDue")}
            </StatusPill>
          </p>
          <p className="mt-2 text-sm text-muted">{t(locale, "tailgate.workingDays")}</p>
        </Link>
      </div>
      {actor.role === "ADMIN" ? (
        <section className="mt-8">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "kiosk.queue")}</h2>
          <ul className="mt-3 space-y-2">
            {awaiting.length === 0 ? <li className="text-sm text-muted">{t(locale, "common.none")}</li> : null}
            {awaiting.map((request) => (
              <li key={request.id}>
                <Link className="font-semibold text-navy underline" href="/app/sign">{request.title}</Link>
                <p className="text-sm text-muted">{request.recordType}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="mt-8">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "dash.tasks")}</h2>
        <ul className="mt-3 space-y-2">
          {tasks.length === 0 ? <li className="text-sm text-muted">{t(locale, "common.none")}</li> : null}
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
      </section>
      <section className="mt-8">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "dash.meetings")}</h2>
        <ul className="mt-3 space-y-2">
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
      </section>
      <section className="mt-8">
        <h2 className="font-serif text-2xl text-navy">{t(locale, "dash.training")}</h2>
        <ul className="mt-3 space-y-2">
          {dash.trainings.map((record) => (
            <li key={record.id} className="text-sm">
              {record.topic} — {record.employee.firstName} {record.employee.lastName} · {formatDateOnly(locale, record.completedOn)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
