import { listDrafts, listOpenFindings } from "@/lib/services/drafts";
import { listProjects } from "@/lib/services/work";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { acceptDraftAction, createDraftAction, rejectDraftAction } from "@/server/draft-actions";

function Projects({ projects, locale }: { projects: { id: string; name: string }[]; locale: "en" | "es" }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold">{t(locale, "nav.projects")}</span>
      <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="projectId" required>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>{project.name}</option>
        ))}
      </select>
    </label>
  );
}

export default async function DraftsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const [drafts, projects, findings] = await Promise.all([
    listDrafts(actor),
    listProjects(actor),
    actor.role === "WORKER" ? Promise.resolve([]) : listOpenFindings(actor),
  ]);
  const projectChoices = projects.items.map((project) => ({ id: project.id, name: project.name }));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-navy">{t(locale, "draft.title")}</h1>
        <p className="note mt-3">{t(locale, "draft.intro")}</p>
      </div>
      <form className="card space-y-3" action={createDraftAction}>
        <input type="hidden" name="kind" value="INCIDENT" />
        <h2 className="font-serif text-xl">{t(locale, "draft.kind.INCIDENT")}</h2>
        <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
        <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
        <label className="block text-sm">{t(locale, "draft.when")} ({t(locale, "draft.pacific")})<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="occurredAt" type="datetime-local" required /></label>
        <label className="block text-sm">{t(locale, "fields.location")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="location" /></label>
        <label className="block text-sm">{t(locale, "draft.type")}
          <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="incidentType" required>
            <option value="NEAR_MISS">{t(locale, "enum.IncidentType.NEAR_MISS")}</option>
            <option value="PROPERTY_DAMAGE">{t(locale, "enum.IncidentType.PROPERTY_DAMAGE")}</option>
            <option value="OTHER">{t(locale, "enum.IncidentType.OTHER")}</option>
          </select>
        </label>
        <label className="block text-sm">{t(locale, "draft.severity")}
          <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="severity" required>
            <option value="LOW">LOW</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HIGH">HIGH</option>
          </select>
        </label>
        {projectChoices.length > 0 ? (
          <label className="block text-sm">{t(locale, "nav.projects")}
            <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="projectId">
              <option value="">{t(locale, "common.none")}</option>
              {projectChoices.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
        ) : null}
        <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
      </form>
      {actor.role !== "WORKER" && projectChoices.length > 0 ? (
        <>
          <form className="card space-y-3" action={createDraftAction}>
            <input type="hidden" name="kind" value="TOOLBOX_TALK" />
            <h2 className="font-serif text-xl">{t(locale, "draft.kind.TOOLBOX_TALK")}</h2>
            <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
            <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
            <Projects projects={projectChoices} locale={locale} />
            <label className="block text-sm">{t(locale, "draft.when")} ({t(locale, "draft.pacific")})<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="scheduledAt" type="datetime-local" required /></label>
            <label className="block text-sm">{t(locale, "draft.leader")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="leaderName" required /></label>
            <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
          </form>
          <form className="card space-y-3" action={createDraftAction}>
            <input type="hidden" name="kind" value="INSPECTION_SUMMARY" />
            <h2 className="font-serif text-xl">{t(locale, "draft.kind.INSPECTION_SUMMARY")}</h2>
            <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
            <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
            <Projects projects={projectChoices} locale={locale} />
            <label className="block text-sm">{t(locale, "draft.when")} ({t(locale, "draft.pacific")})<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="inspectedAt" type="datetime-local" required /></label>
            <label className="block text-sm">{t(locale, "draft.inspector")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="inspectorName" required /></label>
            <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
          </form>
          <form className="card space-y-3" action={createDraftAction}>
            <input type="hidden" name="kind" value="CHECKLIST" />
            <h2 className="font-serif text-xl">{t(locale, "draft.kind.CHECKLIST")}</h2>
            <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
            <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
            <Projects projects={projectChoices} locale={locale} />
            <label className="block text-sm">{t(locale, "draft.when")} ({t(locale, "draft.pacific")})<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="inspectedAt" type="datetime-local" required /></label>
            <label className="block text-sm">{t(locale, "draft.inspector")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="inspectorName" required /></label>
            <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
          </form>
        </>
      ) : null}
      {actor.role !== "WORKER" ? (
        <form className="card space-y-3" action={createDraftAction}>
          <input type="hidden" name="kind" value="IIPP_SUGGESTION" />
          <h2 className="font-serif text-xl">{t(locale, "draft.kind.IIPP_SUGGESTION")}</h2>
          <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
          <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
          <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
        </form>
      ) : null}
      {actor.role !== "WORKER" && findings.length > 0 ? (
        <form className="card space-y-3" action={createDraftAction}>
          <input type="hidden" name="kind" value="CORRECTIVE_ACTION" />
          <h2 className="font-serif text-xl">{t(locale, "draft.kind.CORRECTIVE_ACTION")}</h2>
          <label className="block text-sm">{t(locale, "fields.title")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required /></label>
          <label className="block text-sm">{t(locale, "draft.notes")}<textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={3} /></label>
          <label className="block text-sm">{t(locale, "draft.finding")}
            <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="findingId" required>
              {findings.map((finding) => <option key={finding.id} value={finding.id}>{finding.description.slice(0, 80)}</option>)}
            </select>
          </label>
          <label className="block text-sm">{t(locale, "draft.responsible")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="responsibleName" required /></label>
          <label className="block text-sm">{t(locale, "draft.due")}<input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="dueDate" type="date" required /></label>
          <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
        </form>
      ) : null}
      <ul className="space-y-3">
        {drafts.length === 0 ? <li className="text-sm text-muted">{t(locale, "draft.empty")}</li> : null}
        {drafts.map((draft) => (
          <li key={draft.id} className="card">
            <p className="text-sm font-semibold">{t(locale, `draft.kind.${draft.kind}`)}</p>
            <h2 className="mt-1 font-serif text-xl">{draft.title}</h2>
            <p className="note mt-2">{draft.disclaimer}</p>
            <p className="mt-3 whitespace-pre-wrap text-sm">{draft.body}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <form action={acceptDraftAction}>
                <input type="hidden" name="id" value={draft.id} />
                <button className="btn min-h-11" type="submit">{t(locale, "draft.accept")}</button>
              </form>
              <form action={rejectDraftAction}>
                <input type="hidden" name="id" value={draft.id} />
                <button className="btn-secondary min-h-11" type="submit">{t(locale, "draft.reject")}</button>
              </form>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
