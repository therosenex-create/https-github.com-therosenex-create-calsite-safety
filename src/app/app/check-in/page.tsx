import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { GeoCapture } from "@/components/geo-capture";
import { geoLabels, geoText } from "@/lib/geo-labels";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { formatInZone } from "@/lib/time";
import { projectTimezone } from "@/lib/regulatory-packs";
import {
  getOwnOpenArrival,
  listCheckInProjects,
  listOpenArrivals,
  listOwnArrivals,
} from "@/lib/services/arrivals";
import { checkInAction, checkOutAction } from "@/server/arrival-actions";

export default async function CheckInPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.orgKind !== "CONTRACTOR") redirect("/app");

  if (actor.role !== "WORKER") {
    const open = await listOpenArrivals(actor);
    return (
      <div>
        <h1 className="font-serif text-3xl text-navy">{t(locale, "arrival.managerTitle")}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "arrival.managerIntro")}</p>
        {open.length === 0 ? <p className="mt-6 text-sm text-muted">{t(locale, "arrival.managerEmpty")}</p> : null}
        <ul className="mt-6 space-y-3">
          {open.map((row) => (
            <li key={row.id} className="card">
              <p className="text-lg font-semibold text-navy">
                {row.employee.firstName} {row.employee.lastName}
              </p>
              <p className="mt-1 text-sm">{row.project.name}</p>
              <p className="mt-1 text-sm text-muted">
                {t(locale, "arrival.checkedInAt")}: {formatInZone(locale, row.checkedInAt, projectTimezone(row.project.timezone))}
              </p>
            </li>
          ))}
        </ul>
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
      <h1 className="font-serif text-3xl text-navy">{t(locale, "arrival.title")}</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "arrival.intro")}</p>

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
              <select className="mt-2 min-h-14 w-full rounded-md border border-line bg-white px-3 text-lg" name="projectId" required defaultValue={projects[0]?.id}>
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
