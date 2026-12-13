import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PageHeader, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { can } from "@/lib/authz";
import { formatMoney } from "@/lib/bid-math";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getAgencySolicitation, isAcceptingBids } from "@/lib/services/solicitations";
import { formatDateOnly, formatPacific, pacificTodayInput } from "@/lib/time";
import {
  monitoringRequestAction,
  solicitationAddendumAction,
  solicitationAwardAction,
  solicitationCancelAction,
  solicitationCloseAction,
  solicitationPublishAction,
} from "@/server/platform-actions";

async function load(id: string) {
  const actor = await getActor();
  try {
    return { actor, data: await getAgencySolicitation(actor, id) };
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) notFound();
    throw error;
  }
}

export default async function SolicitationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ actor, data }, locale] = await Promise.all([load(id), getLocale()]);
  const { solicitation: row, addenda, responses, unsealed } = data;
  const canWrite = can(actor, "manage_solicitations") && actor.access.writable;
  const accepting = isAcceptingBids(row);
  const canAward = canWrite && unsealed && (row.status === "CLOSED" || row.status === "OPEN");
  const hidden = <input type="hidden" name="solicitationId" value={row.id} />;
  return (
    <div>
      <p className="mb-2 text-sm">
        <Link className="underline" href="/app/solicitations">
          ← {t(locale, "nav.solicitations")}
        </Link>
      </p>
      <PageHeader title={row.title} subtitle={`${row.number}${row.category ? ` · ${row.category}` : ""}`} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusPill tone={row.effective === "OPEN" ? "ok" : row.effective === "BIDS_DUE_PASSED" ? "due" : "neutral"}>
          {t(locale, `enum.SolicitationStatus.${row.effective}`)}
        </StatusPill>
        <span className="text-sm text-muted">
          {t(locale, "common.due")} {formatPacific(locale, row.dueAt)}
        </span>
      </div>

      <section className="card">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">{t(locale, "bid.estimate")}</dt>
            <dd className="font-semibold">{formatMoney(row.engineerEstimateCents)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.bidBondPercent")}</dt>
            <dd>{row.bidBondPercent !== null ? `${row.bidBondPercent}%` : "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.licenseClassRequired")}</dt>
            <dd>{row.licenseClassRequired ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.prebidAt")}</dt>
            <dd>
              {row.prebidAt ? formatPacific(locale, row.prebidAt) : "—"}
              {row.prebidMandatory ? ` · ${t(locale, "bid.prebidMandatory")}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.maxEmr")}</dt>
            <dd>{row.maxEmr ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.city")}</dt>
            <dd>{[row.city, row.county].filter(Boolean).join(", ") || "—"}</dd>
          </div>
        </dl>
        <h2 className="mt-5 text-sm font-semibold text-navy">{t(locale, "sol.f.description")}</h2>
        <p className="mt-1 whitespace-pre-wrap text-sm">{row.description}</p>
        {row.safetyRequirements ? (
          <>
            <h2 className="mt-4 text-sm font-semibold text-navy">{t(locale, "fields.safetyRequirements")}</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm">{row.safetyRequirements}</p>
          </>
        ) : null}
      </section>

      {canWrite ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {row.status === "DRAFT" ? (
            <ActionForm action={solicitationPublishAction} submitLabel={t(locale, "sol.publish")}>
              {hidden}
            </ActionForm>
          ) : null}
          {row.status === "OPEN" ? (
            <ActionForm action={solicitationCloseAction} submitLabel={t(locale, "sol.close")} secondary>
              {hidden}
            </ActionForm>
          ) : null}
          {row.status !== "AWARDED" && row.status !== "CANCELLED" ? (
            <ActionForm action={solicitationCancelAction} submitLabel={t(locale, "sol.cancel")} secondary>
              {hidden}
            </ActionForm>
          ) : null}
        </div>
      ) : null}

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "sol.addenda")}</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {addenda.length === 0 ? <li className="text-muted">{t(locale, "common.none")}</li> : null}
          {addenda.map((addendum) => (
            <li key={addendum.id}>
              <span className="font-semibold">#{addendum.number}</span> · {formatDateOnly(locale, addendum.issuedOn)} — {addendum.summary}
            </li>
          ))}
        </ul>
        {canWrite && accepting ? (
          <div className="mt-4 border-t border-line pt-4">
            <ActionForm action={solicitationAddendumAction} submitLabel={t(locale, "sol.issueAddendum")} secondary>
              {hidden}
              <TextField label={t(locale, "sol.f.issuedOn")} name="issuedOn" type="date" defaultValue={pacificTodayInput()} required />
              <TextArea label={t(locale, "fields.summary")} name="summary" rows={3} required />
            </ActionForm>
          </div>
        ) : null}
      </section>

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "sol.responses")}</h2>
        <p className="mt-1 text-sm text-muted">{unsealed ? t(locale, "sol.unsealed") : t(locale, "sol.sealed")}</p>
        {canAward && responses.some((r) => r.status === "SUBMITTED") ? <p className="note mt-3">{t(locale, "sol.awardNote")}</p> : null}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 pr-3">{t(locale, "nav.contractors")}</th>
                <th className="py-2 pr-3">{t(locale, "common.status")}</th>
                <th className="py-2 pr-3 text-right">{t(locale, "fields.bidTotal")}</th>
                <th className="py-2 pr-3">{t(locale, "sol.flags")}</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {responses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 text-muted">
                    {t(locale, "common.none")}
                  </td>
                </tr>
              ) : null}
              {responses.map((response) => (
                <tr key={response.id} className="align-top">
                  <td className="py-2 pr-3">
                    <p className="font-semibold">{response.contractor.name}</p>
                    <p className="text-xs text-muted">
                      CSLB {response.contractor.cslbLicenseNumber ?? "—"} · DIR {response.contractor.dirRegistrationNumber ?? "—"}
                      {response.contractor.emrRate !== null ? ` · EMR ${response.contractor.emrRate}` : ""}
                    </p>
                  </td>
                  <td className="py-2 pr-3">
                    <StatusPill tone={response.status === "AWARDED" ? "ok" : response.status === "SUBMITTED" ? "neutral" : "due"}>
                      {t(locale, `enum.ResponseStatus.${response.status}`)}
                    </StatusPill>
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">
                    {response.status === "PLAN_HOLDER" ? "—" : unsealed ? formatMoney(response.bidTotalCents) : t(locale, "sol.sealedCell")}
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    {response.flags.length === 0 ? "—" : response.flags.map((flag) => <p key={flag} className="text-amber">{t(locale, `sol.flag.${flag}`)}</p>)}
                  </td>
                  <td className="space-y-2 py-2">
                    {canAward && response.status === "SUBMITTED" ? (
                      <ActionForm action={solicitationAwardAction} submitLabel={t(locale, "sol.award")}>
                        {hidden}
                        <input type="hidden" name="responseId" value={response.id} />
                      </ActionForm>
                    ) : null}
                    {canWrite && actor.access.features.has("monitoring") && (response.share === null || response.share === "DECLINED" || response.share === "REVOKED") ? (
                      <ActionForm action={monitoringRequestAction} submitLabel={t(locale, "sol.requestMonitoring")} secondary>
                        {hidden}
                        <input type="hidden" name="contractorOrgId" value={response.contractorOrgId} />
                      </ActionForm>
                    ) : response.share ? (
                      <p className="text-xs text-muted">{t(locale, `enum.ShareStatus.${response.share}`)}</p>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-6 text-xs text-muted">{t(locale, "sol.disclaimer")}</p>
    </div>
  );
}
