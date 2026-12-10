import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AttentionList } from "@/components/compliance-summary";
import { PageHeader } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listMonitoredContractors } from "@/lib/services/monitoring";
import { formatPacific } from "@/lib/time";
import { monitoringStopAction } from "@/server/platform-actions";

export default async function ContractorsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const rows = await listMonitoredContractors(actor);
  return (
    <div>
      <PageHeader title={t(locale, "nav.contractors")} subtitle={t(locale, "mon.intro")} />
      <p className="note mb-4">{t(locale, "mon.noScore")}</p>
      <ul className="space-y-3">
        {rows.length === 0 ? <li className="text-sm text-muted">{t(locale, "mon.empty")}</li> : null}
        {rows.map((row) => (
          <li key={row.id} className="card text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                {row.status === "ACTIVE" ? (
                  <Link className="font-semibold underline" href={`/app/contractors/${row.contractorOrgId}`}>
                    {row.contractor.name}
                  </Link>
                ) : (
                  <p className="font-semibold">{row.contractor.name}</p>
                )}
                <p className="text-xs text-muted">
                  CSLB {row.contractor.cslbLicenseNumber ?? "—"} · DIR {row.contractor.dirRegistrationNumber ?? "—"}
                  {row.solicitation ? ` · ${row.solicitation.number}` : ""} · {formatPacific(locale, row.requestedAt)}
                </p>
              </div>
              <StatusPill tone={row.status === "ACTIVE" ? "ok" : row.status === "PENDING" ? "neutral" : "due"}>
                {t(locale, `enum.ShareStatus.${row.status}`)}
              </StatusPill>
            </div>
            {row.summary ? (
              <div className="mt-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "mon.attention")}</p>
                <AttentionList summary={row.summary} locale={locale} />
              </div>
            ) : null}
            {actor.role === "ADMIN" && (row.status === "ACTIVE" || row.status === "PENDING") ? (
              <div className="mt-3">
                <ActionForm action={monitoringStopAction} submitLabel={t(locale, "share.stop")} secondary>
                  <input type="hidden" name="shareId" value={row.id} />
                </ActionForm>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
