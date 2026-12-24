import Link from "next/link";
import { qrSvg } from "@/lib/qr-svg";
import { siteUrl } from "@/lib/site-url";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { EnumOptions, SelectField, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { isAppError } from "@/lib/errors";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getProjectDashboard } from "@/lib/services/reporting";
import { getProject, listEmployeeOptions, projectTailgateStatus } from "@/lib/services/work";
import { issuedKioskMatches, kioskStatus } from "@/lib/services/crew-sign";
import { activePassportItems, issuedPassportMatches, listPassportChoices, passportStatus } from "@/lib/services/passport";
import { archiveProjectAction, assignCrewAction, removeCrewAction, updateProjectAction } from "@/server/actions";
import { issuePassportAction, revokePassportAction, savePassportItemsAction } from "@/server/passport-actions";
import { disableKioskAction, rotateKioskAction } from "@/server/sign-actions";
import { formatDateOnly, toDateInput } from "@/lib/time";
import { STATE_PACK_CHOICES, US_TIMEZONES, isIanaTimeZone } from "@/lib/regulatory-packs";

const owners = ["PRIVATE", "PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT", "HOMEOWNER", "UNKNOWN"] as const;
const works = ["UNKNOWN", "POTENTIALLY_APPLICABLE", "NOT_APPLICABLE", "APPLICABLE", "PENDING_QUALIFIED_REVIEW"] as const;
const statuses = ["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETE"] as const;

export default async function ProjectDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ kiosk?: string; passport?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const project = await getProject(actor, id).catch((error) => {
    if (isAppError(error) && error.code === "not_found") notFound();
    throw error;
  });
  const [people, cadence, dashboard, activeKiosk, issued] = await Promise.all([
    actor.role === "WORKER" ? Promise.resolve([]) : listEmployeeOptions(actor),
    projectTailgateStatus(actor, project.id),
    getProjectDashboard(actor, project.id),
    actor.role === "WORKER" ? Promise.resolve(null) : kioskStatus(actor, project.id),
    actor.role === "WORKER" ? Promise.resolve(false) : issuedKioskMatches(actor, project.id, query.kiosk ?? ""),
  ]);
  const canWrite = actor.role !== "WORKER";
  const [passportActive, passportIssued, choices, markedItems] = canWrite
    ? await Promise.all([
        passportStatus(actor, project.id),
        issuedPassportMatches(actor, project.id, query.passport ?? ""),
        listPassportChoices(actor, project.id),
        activePassportItems(actor, project.id),
      ])
    : [null, false, { meetings: [], inspections: [], documents: [] }, []] as const;
  const marked = new Set(markedItems.map((item) => `${item.kind}:${item.recordId}`));
  const origin = await siteUrl({ allowRequestHost: true });
  const projectGate = origin ? `${origin}/go/${project.id}` : "";
  const legacy = legacyNonSafetyFeaturesEnabled();
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted"><Link href="/app/projects">{t(locale, "nav.projects")}</Link></p>
        <h1 className="font-serif text-3xl text-navy">{project.name}</h1>
        <p className="mt-1 text-sm">{project.streetAddress}, {project.city}, {project.county} County, {project.state}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <Link className="underline" href={`/app/tailgates?project=${project.id}`}>{t(locale, "tailgate.cadence")}</Link>
          <span>{t(locale, "tailgate.last")}: {formatDateOnly(locale, cadence.lastAt)}</span>
          <StatusPill tone={cadence.cadence === "ON_TIME" ? "ok" : "due"}>{t(locale, `enum.TailgateCadence.${cadence.cadence}`)}</StatusPill>
        </p>
        {legacy ? <p className="mt-2 text-sm"><Link className="underline" href={`/app/contracts?project=${project.id}`}>{t(locale, "nav.contracts")}</Link></p> : null}
        {project.code ? <p className="mt-2 text-sm">{t(locale, "fields.projectCode")}: {project.code}</p> : null}
        {!project.jurisdictionConfirmed ? <p className="note mt-3">{t(locale, "hints.jurisdiction")}</p> : null}
        <p className="mt-3 text-sm">{t(locale, `enum.PublicWorksStatus.${project.publicWorksStatus}`)}</p>
        {project.publicWorksRationale ? <p className="text-sm text-muted">{project.publicWorksRationale}</p> : null}
      </div>
      {projectGate ? (
        <section className="card">
          <h2 className="font-serif text-2xl">{t(locale, "qr.projectTitle")}</h2>
          <p className="hint mt-2">{t(locale, "qr.projectHint")}</p>
          <div
            className="qr-print mt-4 inline-block bg-white p-2"
            dangerouslySetInnerHTML={{ __html: qrSvg(projectGate, t(locale, "qr.projectTitle")) }}
          />
          <p className="mt-2 break-all font-mono text-sm">{projectGate}</p>
        </section>
      ) : null}
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "dash.intro")}</h2>
        <ul className="mt-4 space-y-4 text-sm">
          <li>
            <p className="font-semibold">{t(locale, "dash.actions")} · {dashboard.openCorrectiveActions.count}</p>
            <ul className="mt-1 space-y-1">
              {dashboard.openCorrectiveActions.items.map((item) => (
                <li key={item.id}><Link className="underline" href={`/app/inspections/${item.inspectionId}`}>{item.description}</Link></li>
              ))}
            </ul>
          </li>
          <li>
            <p className="font-semibold">{t(locale, "dash.incidents")} · {dashboard.openIncidents.count}</p>
            <ul className="mt-1 space-y-1">
              {dashboard.openIncidents.items.map((item) => (
                <li key={item.id}><Link className="underline" href={`/app/incidents/${item.id}`}>{t(locale, `enum.IncidentType.${item.type}`)}</Link></li>
              ))}
            </ul>
          </li>
          <li>
            <p className="font-semibold">{t(locale, "dash.training")} · {dashboard.trainingPointers.count}</p>
            <ul className="mt-1 space-y-1">
              {dashboard.trainingPointers.items.map((item) => (
                <li key={item.id}><Link className="underline" href={`/app/training/${item.id}`}>{item.topic}</Link> · {t(locale, item.kind === "expired" ? "dash.expired" : "dash.expiring")}</li>
              ))}
            </ul>
          </li>
          {legacy ? (
            <li>
              <p className="font-semibold">{t(locale, "dash.permits")} · {dashboard.permits.count}</p>
              <ul className="mt-1 space-y-1">
                {dashboard.permits.items.map((item) => (
                  <li key={item.id}><Link className="underline" href="/app/permits">{item.permitType}</Link> · {t(locale, `enum.PermitRecordStatus.${item.status}`)}</li>
                ))}
              </ul>
            </li>
          ) : null}
          {legacy ? (
            <li>
              <p className="font-semibold">{t(locale, "dash.closeout")} · {dashboard.closeoutIncomplete.count}</p>
              <p><Link className="underline" href={`/app/public-works?project=${project.id}`}>{t(locale, "nav.publicWorks")}</Link></p>
              <ul className="mt-1">
                {dashboard.closeoutIncomplete.keys.map((key) => <li key={key}>{t(locale, `enum.Closeout.${key}`)}</li>)}
              </ul>
            </li>
          ) : null}
          <li>
            <p className="font-semibold">{t(locale, "dash.pending")} · {dashboard.pendingApplicability.count}</p>
            <ul className="mt-1 space-y-1">
              {dashboard.pendingApplicability.items.map((item) => (
                <li key={item.id}><Link className="underline" href={`/app/regulatory/requirements/${item.id}`}>{item.citation}</Link></li>
              ))}
            </ul>
          </li>
        </ul>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "section.requirements")}</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {project.requirements.length === 0 ? <li>{t(locale, "common.none")}</li> : null}
          {project.requirements.map((row) => (
            <li key={row.id}>
              <Link className="font-semibold underline" href={`/app/regulatory/requirements/${row.requirementId}`}>{row.requirement.citation}</Link>
              {" · "}{t(locale, `enum.ApplicabilityState.${row.applicability}`)}
              <p className="text-muted">{row.rationale}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm"><Link className="underline" href="/app/regulatory">{t(locale, "nav.requirements")}</Link></p>
      </section>
      <section className="card">
        <h2 className="font-serif text-2xl">{t(locale, "section.crew")}</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {project.assignments.length === 0 ? <li>{t(locale, "common.none")}</li> : null}
          {project.assignments.map((assignment) => (
            <li key={assignment.id} className="flex items-center justify-between gap-3">
              <span>{assignment.employee.firstName} {assignment.employee.lastName}</span>
              {canWrite ? (
                <form action={removeCrewAction.bind(null, project.id, assignment.employeeId)}>
                  <button className="btn-secondary" type="submit">{t(locale, "crew.remove")}</button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
        {canWrite ? (
          <div className="mt-4">
            <ActionForm action={assignCrewAction.bind(null, project.id)} submitLabel={t(locale, "crew.add")}>
              <SelectField label={t(locale, "fields.employee")} name="employeeId">
                {people.map((person) => (
                  <option key={person.id} value={person.id}>{person.lastName}, {person.firstName}</option>
                ))}
              </SelectField>
            </ActionForm>
          </div>
        ) : null}
      </section>
      {canWrite ? (
        <section className="card">
          <h2 className="font-serif text-2xl">{t(locale, "kiosk.fieldEntrance")}</h2>
          <p className="mt-2 text-sm">{t(locale, "kiosk.signingOnly")}</p>
          <p className="mt-2 text-sm">{t(locale, "sign.intro")}</p>
          <p className="note mt-3">{t(locale, "kiosk.paperOption")}</p>
          {issued && query.kiosk ? (
            <div className="mt-4">
              <p className="text-sm">{t(locale, "kiosk.tokenOnce")}</p>
              <p className="mt-2 break-all font-mono text-sm">/k/{query.kiosk}</p>
              <p className="mt-3 flex flex-wrap gap-3">
                <Link className="btn" href={`/k/${query.kiosk}`}>{t(locale, "kiosk.openLink")}</Link>
                <Link className="btn-secondary" href={`/api/sign/poster/${query.kiosk}`}>{t(locale, "kiosk.poster")}</Link>
              </p>
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={rotateKioskAction.bind(null, project.id)}>
              <button className="btn min-h-14" type="submit">{activeKiosk ? t(locale, "kiosk.rotate") : t(locale, "kiosk.openLink")}</button>
            </form>
            {activeKiosk ? (
              <form action={disableKioskAction.bind(null, project.id)}>
                <button className="btn-secondary min-h-14" type="submit">{t(locale, "kiosk.disable")}</button>
              </form>
            ) : null}
          </div>
        </section>
      ) : null}
      {canWrite ? (
        <section className="card">
          <h2 className="font-serif text-2xl">{t(locale, "passport.title")}</h2>
          <p className="mt-2 text-sm">{t(locale, "passport.intro")}</p>
          {passportIssued && query.passport ? (
            <div className="mt-4">
              <p className="text-sm">{t(locale, "passport.tokenOnce")}</p>
              <div
                className="qr-print mt-4 inline-block bg-white p-2"
                dangerouslySetInnerHTML={{ __html: qrSvg(origin ? `${origin}/p/${query.passport}` : `/p/${query.passport}`, t(locale, "passport.title")) }}
              />
              <p className="mt-2 break-all font-mono text-sm">/p/{query.passport}</p>
            </div>
          ) : null}
          {passportActive ? <p className="note mt-3">{t(locale, "passport.active")}</p> : null}
          <form className="mt-4 space-y-3" action={(passportActive ? savePassportItemsAction : issuePassportAction).bind(null, project.id)}>
            {passportIssued && query.passport ? <input type="hidden" name="token" value={query.passport} /> : null}
            {choices.meetings.map((meeting) => (
              <label key={meeting.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="hidden" name="shown" value={`MEETING:${meeting.id}`} />
                <input type="checkbox" name="item" value={`MEETING:${meeting.id}`} defaultChecked={marked.has(`MEETING:${meeting.id}`)} />
                <span>{t(locale, "passport.kind.MEETING")} · {meeting.title}</span>
              </label>
            ))}
            {choices.inspections.map((inspection) => (
              <label key={inspection.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="hidden" name="shown" value={`INSPECTION:${inspection.id}`} />
                <input type="checkbox" name="item" value={`INSPECTION:${inspection.id}`} defaultChecked={marked.has(`INSPECTION:${inspection.id}`)} />
                <span>{t(locale, "passport.kind.INSPECTION")} · {inspection.category}</span>
              </label>
            ))}
            {choices.documents.map((document) => (
              <label key={document.id} className="flex min-h-11 items-center gap-3 text-sm">
                <input type="hidden" name="shown" value={`DOCUMENT:${document.id}`} />
                <input type="checkbox" name="item" value={`DOCUMENT:${document.id}`} defaultChecked={marked.has(`DOCUMENT:${document.id}`)} />
                <span>{t(locale, "passport.kind.DOCUMENT")} · {document.title}</span>
              </label>
            ))}
            <button className="btn min-h-14" type="submit">{t(locale, passportActive ? "passport.save" : "passport.issue")}</button>
          </form>
          {passportActive ? (
            <form className="mt-3" action={revokePassportAction.bind(null, project.id)}>
              <button className="btn-secondary min-h-14" type="submit">{t(locale, "passport.revoke")}</button>
            </form>
          ) : null}
        </section>
      ) : null}
      {canWrite ? (
        <section className="card">
          <h2 className="font-serif text-2xl">{t(locale, "section.details")}</h2>
          <div className="mt-4">
            <ActionForm action={updateProjectAction.bind(null, project.id)} submitLabel={t(locale, "actions.save")}>
              <TextField label={t(locale, "fields.name")} name="name" required defaultValue={project.name} />
              <TextField label={t(locale, "fields.projectCode")} name="code" defaultValue={project.code} hint={t(locale, "kiosk.projectCode")} />
              <TextField label={t(locale, "fields.jobsiteName")} name="jobsiteName" defaultValue={project.jobsiteName} />
              <TextField label={t(locale, "fields.streetAddress")} name="streetAddress" required defaultValue={project.streetAddress} />
              <div className="grid gap-4 md:grid-cols-2">
                <TextField label={t(locale, "fields.city")} name="city" required defaultValue={project.city} />
                <TextField label={t(locale, "fields.county")} name="county" required defaultValue={project.county} />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <TextField label={t(locale, "fields.state")} name="state" required defaultValue={project.state} />
                <TextField label={t(locale, "fields.postalCode")} name="postalCode" defaultValue={project.postalCode} />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <SelectField label={t(locale, "fields.timezone")} name="timezone" defaultValue={project.timezone || "America/Los_Angeles"}>
                  {US_TIMEZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>{locale === "es" ? zone.nameEs : zone.nameEn}</option>
                  ))}
                  {project.timezone && isIanaTimeZone(project.timezone) && !US_TIMEZONES.some((zone) => zone.id === project.timezone) ? (
                    <option value={project.timezone}>{project.timezone}</option>
                  ) : null}
                </SelectField>
                <SelectField label={t(locale, "fields.regulatoryPackCode")} name="regulatoryPackCode" defaultValue={project.regulatoryPackCode ?? ""}>
                  {STATE_PACK_CHOICES.map((item) => (
                    <option key={item.code || "none"} value={item.code}>{locale === "es" ? item.nameEs : item.nameEn}</option>
                  ))}
                </SelectField>
              </div>
              <SelectField label={t(locale, "fields.ownerType")} name="ownerType" defaultValue={project.ownerType}>
                <EnumOptions locale={locale} group="OwnerType" values={owners} />
              </SelectField>
              <TextField label={t(locale, "fields.ownerName")} name="ownerName" defaultValue={project.ownerName} />
              <SelectField label={t(locale, "fields.publicWorksStatus")} name="publicWorksStatus" defaultValue={project.publicWorksStatus} hint={t(locale, "hints.publicWorks")}>
                <EnumOptions locale={locale} group="PublicWorksStatus" values={works} />
              </SelectField>
              <TextArea label={t(locale, "fields.publicWorksRationale")} name="publicWorksRationale" defaultValue={project.publicWorksRationale} />
              <TextArea label={t(locale, "fields.scopeOfWork")} name="scopeOfWork" defaultValue={project.scopeOfWork} />
              <TextArea label={t(locale, "fields.description")} name="description" defaultValue={project.description} />
              <div className="grid gap-4 md:grid-cols-2">
                <TextField label={t(locale, "fields.startDate")} name="startDate" type="date" defaultValue={toDateInput(project.startDate)} />
                <TextField label={t(locale, "fields.endDate")} name="endDate" type="date" defaultValue={toDateInput(project.endDate)} />
              </div>
              <SelectField label={t(locale, "fields.status")} name="status" defaultValue={project.status === "ARCHIVED" ? "COMPLETE" : project.status}>
                <EnumOptions locale={locale} group="ProjectStatus" values={statuses} />
              </SelectField>
              <SelectField label={t(locale, "fields.jurisdictionConfirmed")} name="jurisdictionConfirmed" defaultValue={project.jurisdictionConfirmed ? "yes" : "no"}>
                <option value="no">{t(locale, "no")}</option>
                <option value="yes">{t(locale, "yes")}</option>
              </SelectField>
            </ActionForm>
          </div>
          <form className="mt-4" action={archiveProjectAction.bind(null, project.id)}>
            <button className="btn-secondary" type="submit">{t(locale, "actions.archive")}</button>
            <p className="hint">{t(locale, "common.archiveConfirm")}</p>
          </form>
        </section>
      ) : null}
    </div>
  );
}
