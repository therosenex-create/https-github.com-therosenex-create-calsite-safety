import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PageHeader, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { formatMoney } from "@/lib/bid-math";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getOpportunity, isAcceptingBids } from "@/lib/services/solicitations";
import { formatDateOnly, formatPacific } from "@/lib/time";
import { opportunityImportAction, opportunityJoinAction, opportunitySubmitAction, opportunityWithdrawAction } from "@/server/platform-actions";

export default async function OpportunityDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  let data: Awaited<ReturnType<typeof getOpportunity>>;
  try {
    data = await getOpportunity(actor, id);
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) notFound();
    throw error;
  }
  const { solicitation: row, addenda, mine, planHolders, importedBidId } = data;
  const accepting = isAcceptingBids(row);
  const canRespond = actor.role !== "WORKER" && actor.access.writable && accepting;
  const hidden = <input type="hidden" name="solicitationId" value={row.id} />;
  return (
    <div>
      <p className="mb-2 text-sm">
        <Link className="underline" href="/app/opportunities">
          ← {t(locale, "nav.opportunities")}
        </Link>
      </p>
      <PageHeader title={row.title} subtitle={`${row.organization.name} · ${row.number}`} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StatusPill tone={accepting ? "ok" : "due"}>{t(locale, `enum.SolicitationStatus.${row.effective}`)}</StatusPill>
        {mine ? <StatusPill tone="neutral">{t(locale, `enum.ResponseStatus.${mine.status}`)}</StatusPill> : null}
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
              {row.prebidLocation ? ` · ${row.prebidLocation}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.maxEmr")}</dt>
            <dd>{row.maxEmr ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "fields.contactName")}</dt>
            <dd>{[row.contactName, row.contactEmail].filter(Boolean).join(" · ") || "—"}</dd>
          </div>
        </dl>
        <h2 className="mt-5 text-sm font-semibold text-navy">{t(locale, "fields.description")}</h2>
        <p className="mt-1 whitespace-pre-wrap text-sm">{row.description}</p>
        {row.safetyRequirements ? (
          <>
            <h2 className="mt-4 text-sm font-semibold text-navy">{t(locale, "fields.safetyRequirements")}</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm">{row.safetyRequirements}</p>
          </>
        ) : null}
      </section>

      <div className="mt-4 flex flex-wrap gap-3">
        {canRespond && !mine ? (
          <ActionForm action={opportunityJoinAction} submitLabel={t(locale, "opp.join")} secondary>
            {hidden}
          </ActionForm>
        ) : null}
        {importedBidId ? (
          <Link className="btn-secondary" href={`/app/bids/${importedBidId}`}>
            {t(locale, "opp.openBid")}
          </Link>
        ) : actor.role !== "WORKER" && actor.access.features.has("bid_desk") && actor.access.writable ? (
          <ActionForm action={opportunityImportAction} submitLabel={t(locale, "opp.import")} secondary>
            {hidden}
          </ActionForm>
        ) : null}
      </div>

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
      </section>

      {canRespond ? (
        <section className="card mt-6">
          <h2 className="font-serif text-xl text-navy">{t(locale, "opp.submit")}</h2>
          <p className="mt-1 text-sm text-muted">{t(locale, "opp.submitHint")}</p>
          <div className="mt-4">
            <ActionForm action={opportunitySubmitAction} submitLabel={t(locale, "opp.submit")}>
              {hidden}
              <TextField label={t(locale, "fields.bidTotal")} name="bidTotal" required defaultValue={mine?.bidTotalCents ? (mine.bidTotalCents / 100).toFixed(2) : ""} hint="$412,850.00" />
              <TextField label={t(locale, "fields.addendaAcknowledged")} name="addendaAcknowledged" type="number" required defaultValue={String(mine?.addendaAcknowledged ?? 0)} hint={`${t(locale, "sol.addenda")}: ${addenda.length}`} />
              <TextArea label={t(locale, "fields.notes")} name="note" rows={2} />
            </ActionForm>
          </div>
          {mine?.status === "SUBMITTED" ? (
            <div className="mt-4 border-t border-line pt-4">
              <ActionForm action={opportunityWithdrawAction} submitLabel={t(locale, "opp.withdraw")} secondary>
                {hidden}
              </ActionForm>
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "sol.planHolders")}</h2>
        <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
          {planHolders.length === 0 ? <li className="text-muted">{t(locale, "common.none")}</li> : null}
          {planHolders.map((name, index) => (
            <li key={`${name}-${index}`}>{name}</li>
          ))}
        </ul>
      </section>
      <p className="mt-6 text-xs text-muted">{t(locale, "sol.disclaimer")}</p>
    </div>
  );
}
