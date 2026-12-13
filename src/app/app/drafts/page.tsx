import { DRAFT_KINDS, listDrafts } from "@/lib/services/drafts";
import { listProjects } from "@/lib/services/work";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { acceptDraftAction, createDraftAction, rejectDraftAction } from "@/server/draft-actions";

export default async function DraftsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const [drafts, projects] = await Promise.all([listDrafts(actor), listProjects(actor)]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl text-navy">{t(locale, "draft.title")}</h1>
        <p className="note mt-3">{t(locale, "draft.intro")}</p>
      </div>
      <form className="card space-y-3" action={createDraftAction}>
        <label className="block text-sm">
          <span className="font-semibold">{t(locale, "draft.kind")}</span>
          <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="kind">
            {DRAFT_KINDS.filter((kind) => actor.role !== "WORKER" || kind === "INCIDENT").map((kind) => (
              <option key={kind} value={kind}>{t(locale, `draft.kind.${kind}`)}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="font-semibold">{t(locale, "fields.title")}</span>
          <input className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="title" required />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">{t(locale, "draft.notes")}</span>
          <textarea className="mt-1 w-full rounded-md border border-line px-3 py-2" name="notes" required rows={4} />
        </label>
        {projects.items.length > 0 ? (
          <label className="block text-sm">
            <span className="font-semibold">{t(locale, "nav.projects")}</span>
            <select className="mt-1 w-full min-h-11 rounded-md border border-line px-3" name="projectId">
              <option value="">{t(locale, "common.none")}</option>
              {projects.items.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </label>
        ) : null}
        <button className="btn min-h-14" type="submit">{t(locale, "draft.save")}</button>
      </form>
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
