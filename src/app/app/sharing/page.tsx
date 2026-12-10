import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listSharesForContractor } from "@/lib/services/monitoring";
import { formatPacific } from "@/lib/time";
import { shareRespondAction, shareRevokeAction } from "@/server/platform-actions";

export default async function SharingPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const shares = await listSharesForContractor(actor);
  const isAdmin = actor.role === "ADMIN";
  return (
    <div>
      <PageHeader title={t(locale, "nav.sharing")} subtitle={t(locale, "share.intro")} />
      <ul className="space-y-3">
        {shares.length === 0 ? <li className="text-sm text-muted">{t(locale, "share.empty")}</li> : null}
        {shares.map((share) => (
          <li key={share.id} className="card text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{share.agency.name}</p>
                <p className="text-xs text-muted">
                  {share.solicitation ? `${share.solicitation.number} · ${share.solicitation.title} · ` : ""}
                  {formatPacific(locale, share.requestedAt)}
                </p>
                {share.note ? <p className="mt-1">{share.note}</p> : null}
              </div>
              <StatusPill tone={share.status === "ACTIVE" ? "ok" : share.status === "PENDING" ? "due" : "neutral"}>
                {t(locale, `enum.ShareStatus.${share.status}`)}
              </StatusPill>
            </div>
            {isAdmin ? (
              <div className="mt-3 flex flex-wrap gap-3">
                {share.status === "PENDING" ? (
                  <>
                    <ActionForm action={shareRespondAction} submitLabel={t(locale, "share.accept")}>
                      <input type="hidden" name="shareId" value={share.id} />
                      <input type="hidden" name="decision" value="accept" />
                    </ActionForm>
                    <ActionForm action={shareRespondAction} submitLabel={t(locale, "share.decline")} secondary>
                      <input type="hidden" name="shareId" value={share.id} />
                      <input type="hidden" name="decision" value="decline" />
                    </ActionForm>
                  </>
                ) : null}
                {share.status === "ACTIVE" ? (
                  <ActionForm action={shareRevokeAction} submitLabel={t(locale, "share.revoke")} secondary>
                    <input type="hidden" name="shareId" value={share.id} />
                  </ActionForm>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
