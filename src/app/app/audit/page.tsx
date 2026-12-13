import Link from "next/link";
import { notFound } from "next/navigation";
import { hasFeature } from "@/lib/authz";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listAudit } from "@/lib/services/regulatory";
import { formatPacific } from "@/lib/time";
import { isAppError } from "@/lib/errors";

export default async function AuditPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.role !== "ADMIN") notFound();
  const events = await listAudit(actor).catch((error) => {
    if (isAppError(error)) notFound();
    throw error;
  });
  return (
    <div>
      <p className="text-sm"><Link href="/app/settings">{t(locale, actor.orgKind === "AGENCY" ? "agency.settings" : "nav.settings")}</Link></p>
      <h1 className="font-serif text-3xl text-navy">{t(locale, actor.orgKind === "AGENCY" ? "agency.audit" : "nav.audit")}</h1>
      <p className="mt-2 text-sm text-muted">{t(locale, "audit.readOnly")}</p>
      {hasFeature(actor, "audit_export") ? <p className="mt-3 text-sm"><a className="underline" href="/api/audit/export">{t(locale, "audit.download")}</a></p> : null}
      <ul className="mt-4 space-y-2 text-sm">
        {events.map((event) => (
          <li key={event.id} className="card">
            <p className="font-semibold">{event.action} · {event.entityType}</p>
            <p className="text-muted">{formatPacific(locale, event.createdAt)} · {event.actor.name} · {t(locale, `enum.MembershipRole.${event.actorRole}`)}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
