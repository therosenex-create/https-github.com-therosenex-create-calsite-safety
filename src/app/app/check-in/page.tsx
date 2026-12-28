import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { GeoCapture } from "@/components/geo-capture";
import { geoLabels, geoText } from "@/lib/geo-labels";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { formatInZone, localDateInZone } from "@/lib/time";
import { projectTimezone } from "@/lib/regulatory-packs";
import {
  getOwnOpenArrival,
  listCheckInProjects,
  listOpenArrivalsByProject,
  listOwnArrivals,
  missedCheckout,
} from "@/lib/services/arrivals";
import { listProjectOptions } from "@/lib/services/work";
import { checkInAction, checkOutAction } from "@/server/arrival-actions";
import { CheckInConnection } from "@/components/check-in-connection";

export default async function CheckInPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind !== "CONTRACTOR") redirect("/app");

  if (actor.role !== "WORKER") {
    const [groups, projects] = await Promise.all([listOpenArrivalsByProject(actor), listProjectOptions(actor)]);
    const today = localDateInZone(new Date(), "America/Los_Angeles");
    return (
      <div>
        <p className="eyebrow">{t(locale, "nav.attendance")}</p>
        <h1 className="mt-2 font-serif text-3xl text-navy">{t(locale, "arrival.managerTitle")}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "arrival.managerIntro")}</p>
        {groups.length === 0 ? <p className="mt-6 text-sm text-muted">{t(locale, "arrival.managerEmpty")}</p> : null}
        <div className="mt-6 space-y-6">
          {groups.map((group) => (
            <section key={group.projectId} className="card">
              <h2 className="font-serif text-2xl text-navy">{group.projectName}</h2>
              <p className="mt-1 text-sm">
                {t(locale, "arrival.headcount")}: {group.count}
              </p>
              <ul className="mt-3 space-y-3">
                {group.rows.map((row) => {
                  const missed = missedCheckout(row.checkedInAt, row.checkedOutAt, row.project.timezone);
                  return (
                    <li key={row.id}>
                      <p className="text-lg font-semibold text-navy">
                        {row.employee.firstName} {row.employee.lastName}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {t(locale, "arrival.checkedInAt")}: {formatInZone(locale, row.checkedInAt, projectTimezone(row.project.timezone))}
                      </p>
                      {missed ? <p className="note mt-2">{t(locale, "arrival.missed")}. {t(locale, "arrival.missedNote")}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        {projects.length > 0 ? (
          <form className="card mt-6 space-y-3" method="get" action="/api/arrivals/export">
            <label className="block">
              <span className="label">{t(locale, "arrival.exportProject")}</span>
              <select className="input" name="projectId" defaultValue={projects[0]?.id} required>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">{t(locale, "arrival.exportFrom")}</span>
              <input className="input" type="date" name="from" defaultValue={today} required />
            </label>
            <label className="block">
              <span className="label">{t(locale, "arrival.exportTo")}</span>
              <input className="input" type="date" name="to" defaultValue={today} required />
            </label>
            <button className="btn" type="submit">{t(locale, "arrival.export")}</button>
          </form>
        ) : null}
      </div>
    );
  }

  const [projects, open, recent] = await Promise.all([
    listCheckInProjects(actor),
    getOwnOpenArrival(actor),
    listOwnArrivals(actor),
  ]);

  return (
    <div>
      <p className="eyebrow">{t(locale, "nav.attendance")}</p>
      <h1 className="mt-2 font-serif text-3xl text-navy">{t(locale, "arrival.title")}</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "arrival.intro")}</p>

      <CheckInConnection message={t(locale, "offline.checkInOnline")}>
      {open ? (
        <section className="mt-6 space-y-4">
          <p className="note">
            {t(locale, "arrival.open")}: {open.project.name}
            <br />
            {t(locale, "arrival.checkedInAt")}: {formatInZone(locale, open.checkedInAt, projectTimezone(open.project.timezone))}
          </p>
          {geoText(locale, {
            latitude: open.checkInLatitude,
            longitude: open.checkInLongitude,
            locationAccuracyM: open.checkInAccuracyM,
          }) ? (
            <p className="text-sm text-muted">
              {geoText(locale, {
                latitude: open.checkInLatitude,
                longitude: open.checkInLongitude,
                locationAccuracyM: open.checkInAccuracyM,
              })}
            </p>
          ) : null}
          <ActionForm action={checkOutAction} submitLabel={t(locale, "arrival.checkOut")} wide>
            <GeoCapture labels={geoLabels(locale)} />
          </ActionForm>
        </section>
      ) : projects.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t(locale, "arrival.noProjects")}</p>
      ) : (
        <section className="mt-6">
          <ActionForm action={checkInAction} submitLabel={t(locale, "arrival.checkIn")} wide>
            <label className="block text-base font-semibold text-navy">
              {t(locale, "arrival.project")}
              <select className="mt-2 min-h-16 w-full rounded-xl border border-line bg-white px-3 text-lg" name="projectId" required defaultValue={projects[0]?.id}>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <GeoCapture labels={geoLabels(locale)} />
          </ActionForm>
        </section>
      )}
      </CheckInConnection>

      {recent.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "arrival.recent")}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {recent.map((row) => (
              <li key={row.id}>
                {row.project.name}
                {" · "}
                {formatInZone(locale, row.checkedInAt, projectTimezone(row.project.timezone))}
                {row.checkedOutAt ? ` → ${formatInZone(locale, row.checkedOutAt, projectTimezone(row.project.timezone))}` : ` · ${t(locale, "arrival.stillIn")}`}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
