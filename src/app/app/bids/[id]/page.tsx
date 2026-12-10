import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CheckBox, EnumOptions, PageHeader, SelectField, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { assistantConfigured } from "@/lib/bid-assist";
import { extensionCents, formatMoney, formatQuantity, varianceFromEstimate } from "@/lib/bid-math";
import { PRICE_GUIDE, PRICE_GUIDE_REVISION } from "@/lib/bid-price-guide";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getBid } from "@/lib/services/bids";
import { formatDateOnly, formatPacific } from "@/lib/time";
import { BID_ITEM_KINDS, BID_STATUSES } from "@/lib/validation";
import {
  bidAcknowledgeAction,
  bidAddendumAction,
  bidAssistAction,
  bidConvertAction,
  bidDraftItemsAction,
  bidItemAction,
  bidItemDeleteAction,
  bidSettingsAction,
} from "@/server/actions";

function List({ title, rows }: { title: string; rows: string[] }) {
  if (!rows.length) return null;
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {rows.map((row, index) => (
          <li key={index}>{row}</li>
        ))}
      </ul>
    </div>
  );
}

export default async function BidDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const canWrite = actor.role !== "WORKER";
  const view = await getBid(actor, id).catch((error) => {
    if (isAppError(error) && error.code === "not_found") notFound();
    throw error;
  });
  const { bid, totals, readiness, latestAssist } = view;
  const variance = totals.totalBaseBidCents > 0 ? varianceFromEstimate(totals.totalBaseBidCents, bid.engineerEstimateCents) : null;
  const ready = readiness.filter((check) => check.ok).length;
  const nextAddendum = bid.addenda.reduce((max, row) => Math.max(max, row.number), 0) + 1;
  const assist = latestAssist?.result;
  return (
    <div>
      <p className="text-sm">
        <Link href="/app/bids">{t(locale, "nav.bids")}</Link>
      </p>
      <PageHeader title={bid.title} subtitle={`${bid.agencyName} · ${bid.bidNumber}`} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <StatusPill tone={bid.status === "AWARDED" ? "ok" : "neutral"}>{t(locale, `enum.BidStatus.${bid.status}`)}</StatusPill>
        <span>
          {t(locale, "bid.due")}: <strong>{formatPacific(locale, bid.dueAt)}</strong>
        </span>
        {bid.prebidAt ? (
          <span>
            · {t(locale, "bid.prebid")}: {formatPacific(locale, bid.prebidAt)}
            {bid.prebidMandatory ? ` (${t(locale, "bid.prebidMandatory")})` : ""}
          </span>
        ) : null}
        {bid.portalUrl ? (
          <a className="underline" href={bid.portalUrl} target="_blank" rel="noopener noreferrer">
            {t(locale, "bid.portal")}
          </a>
        ) : null}
        <Link className="btn-secondary no-print" href={`/app/bids/${bid.id}/print`}>
          {t(locale, "bid.print")}
        </Link>
      </div>

      <section className="card">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-serif text-xl text-navy">{t(locale, "bid.readiness")}</h2>
          <StatusPill tone={ready === readiness.length ? "ok" : "due"}>
            {ready}/{readiness.length}
          </StatusPill>
        </div>
        <ul className="mt-3 space-y-2 text-sm">
          {readiness.map((check) => (
            <li key={check.key} className="flex gap-2">
              <span aria-hidden className={check.ok ? "text-pine" : "text-amber"}>
                {check.ok ? "✓" : "!"}
              </span>
              <span>{check.detail}</span>
            </li>
          ))}
        </ul>
        {canWrite ? (
          <div className="mt-4 border-t border-line pt-4">
            <ActionForm action={bidSettingsAction} submitLabel={t(locale, "actions.save")} secondary>
              <input type="hidden" name="bidId" value={bid.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField label={t(locale, "fields.status")} name="status" defaultValue={bid.status}>
                  <EnumOptions locale={locale} group="BidStatus" values={BID_STATUSES} />
                </SelectField>
                <TextField label={t(locale, "bid.contingency")} name="contingencyPercent" defaultValue={String(bid.contingencyPercent)} />
              </div>
              <CheckBox name="contingencyInBid" label={t(locale, "bid.contingencyInBid")} defaultChecked={bid.contingencyInBid} />
              {bid.prebidMandatory ? <CheckBox name="prebidAttended" label={t(locale, "bid.prebidAttended")} defaultChecked={bid.prebidAttended} /> : <input type="hidden" name="prebidAttended" value="" />}
            </ActionForm>
          </div>
        ) : null}
      </section>

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "bid.sheet")}</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="py-2 pr-2">{t(locale, "bid.itemNo")}</th>
                <th className="py-2 pr-2">{t(locale, "fields.description")}</th>
                <th className="py-2 pr-2">{t(locale, "bid.unit")}</th>
                <th className="py-2 pr-2 text-right">{t(locale, "bid.qty")}</th>
                <th className="py-2 pr-2 text-right">{t(locale, "bid.unitPrice")}</th>
                <th className="py-2 pr-2 text-right">{t(locale, "bid.extension")}</th>
                {canWrite ? <th className="py-2" /> : null}
              </tr>
            </thead>
            <tbody>
              {bid.items.length === 0 ? (
                <tr>
                  <td className="py-3 text-muted" colSpan={7}>
                    {t(locale, "common.none")}
                  </td>
                </tr>
              ) : null}
              {bid.items.map((item) => (
                <tr key={item.id} className="border-b border-line align-top">
                  <td className="py-2 pr-2 font-semibold">{item.itemNo}</td>
                  <td className="py-2 pr-2">
                    {item.description}
                    <span className="block text-xs text-muted">
                      {t(locale, `enum.BidItemKind.${item.kind}`)} · {t(locale, `enum.BidItemSource.${item.source}`)}
                      {item.priceGuideCode ? ` · ${item.priceGuideCode}` : ""}
                    </span>
                    {item.notes ? <span className="block text-xs text-muted">{item.notes}</span> : null}
                  </td>
                  <td className="py-2 pr-2">{item.unit}</td>
                  <td className="py-2 pr-2 text-right">{formatQuantity(item.quantity)}</td>
                  <td className="py-2 pr-2 text-right">{formatMoney(item.unitPriceCents)}</td>
                  <td className="py-2 pr-2 text-right font-semibold">{formatMoney(extensionCents(item.quantity, item.unitPriceCents))}</td>
                  {canWrite ? (
                    <td className="py-2">
                      <ActionForm action={bidItemDeleteAction} submitLabel={t(locale, "bid.remove")} secondary>
                        <input type="hidden" name="bidId" value={bid.id} />
                        <input type="hidden" name="itemId" value={item.id} />
                      </ActionForm>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mt-6 font-semibold text-navy">{t(locale, "bid.totals")}</h3>
        <ol className="mt-2 space-y-2 text-sm">
          {totals.steps.map((step) => (
            <li key={step.label} className={step.label === "Total base bid" ? "rounded-md bg-sand p-2 font-semibold" : ""}>
              <div className="flex justify-between gap-3">
                <span>{step.label}</span>
                <span>{formatMoney(step.cents)}</span>
              </div>
              <p className="break-words text-xs text-muted">{step.formula}</p>
            </li>
          ))}
        </ol>
        {variance !== null ? (
          <p className="mt-3 text-sm">
            {t(locale, "bid.variance")}: {formatMoney(bid.engineerEstimateCents)} · <strong>{variance > 0 ? "+" : ""}{variance}%</strong>
          </p>
        ) : null}
        {totals.alternateTotals.length ? (
          <div className="mt-3 text-sm">
            <p className="font-semibold">{t(locale, "bid.alternates")}</p>
            <ul className="mt-1 space-y-1">
              {totals.alternateTotals.map((alternate) => (
                <li key={alternate.itemNo} className="flex justify-between gap-3">
                  <span>
                    {alternate.itemNo} · {alternate.description}
                  </span>
                  <span>{formatMoney(alternate.cents)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {canWrite ? (
          <details className="mt-6 border-t border-line pt-4">
            <summary className="cursor-pointer font-semibold text-navy">{t(locale, "bid.addItem")}</summary>
            <div className="mt-4">
              <ActionForm action={bidItemAction} submitLabel={t(locale, "bid.addItem")}>
                <input type="hidden" name="bidId" value={bid.id} />
                <SelectField label={t(locale, "bid.priceGuide")} name="priceGuideCode" hint={`${t(locale, "bid.priceGuideHint")} ${PRICE_GUIDE_REVISION}.`}>
                  <option value="">—</option>
                  {PRICE_GUIDE.map((item) => (
                    <option key={item.code} value={item.code}>
                      {item.description} · {formatMoney(item.lowCents)}–{formatMoney(item.highCents)} / {item.unit} (typ. {formatMoney(item.typicalCents)})
                    </option>
                  ))}
                </SelectField>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label={t(locale, "fields.itemNo")} name="itemNo" />
                  <TextField label={t(locale, "fields.unit")} name="unit" hint="LS, LF, SF, SY, TON, EA" />
                  <SelectField label={t(locale, "bid.kind")} name="kind" defaultValue="BASE">
                    <EnumOptions locale={locale} group="BidItemKind" values={BID_ITEM_KINDS} />
                  </SelectField>
                </div>
                <TextField label={t(locale, "fields.description")} name="description" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t(locale, "fields.quantity")} name="quantity" required />
                  <TextField label={t(locale, "fields.unitPrice")} name="unitPrice" />
                </div>
                <TextField label={t(locale, "fields.notes")} name="notes" />
              </ActionForm>
            </div>
          </details>
        ) : null}
      </section>

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "bid.addenda")}</h2>
        <ul className="mt-3 space-y-3 text-sm">
          {bid.addenda.length === 0 ? <li className="text-muted">{t(locale, "common.none")}</li> : null}
          {bid.addenda.map((addendum) => (
            <li key={addendum.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  #{addendum.number} · {formatDateOnly(locale, addendum.issuedOn)}
                  {addendum.affectsPricing ? ` · ${t(locale, "bid.affectsPricing")}` : ""}
                </p>
                {addendum.acknowledgedAt ? (
                  <StatusPill tone="ok">
                    {t(locale, "bid.acknowledged")} {formatPacific(locale, addendum.acknowledgedAt)}
                  </StatusPill>
                ) : (
                  <StatusPill tone="due">{t(locale, "bid.notAcknowledged")}</StatusPill>
                )}
              </div>
              <p className="mt-2 whitespace-pre-wrap">{addendum.summary}</p>
              {canWrite && !addendum.acknowledgedAt ? (
                <div className="mt-2">
                  <ActionForm action={bidAcknowledgeAction} submitLabel={t(locale, "bid.acknowledge")} variant="amber">
                    <input type="hidden" name="bidId" value={bid.id} />
                    <input type="hidden" name="addendumId" value={addendum.id} />
                  </ActionForm>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        {canWrite ? (
          <details className="mt-4 border-t border-line pt-4">
            <summary className="cursor-pointer font-semibold text-navy">{t(locale, "actions.add")}</summary>
            <div className="mt-4">
              <ActionForm action={bidAddendumAction} submitLabel={t(locale, "actions.save")}>
                <input type="hidden" name="bidId" value={bid.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t(locale, "fields.number")} name="number" type="number" defaultValue={String(nextAddendum)} required />
                  <TextField label={t(locale, "fields.issuedOn")} name="issuedOn" type="date" required />
                </div>
                <TextArea label={t(locale, "fields.summary")} name="summary" required rows={3} />
                <CheckBox name="affectsPricing" label={t(locale, "bid.affectsPricing")} />
              </ActionForm>
            </div>
          </details>
        ) : null}
      </section>

      <section className="card mt-6">
        <h2 className="font-serif text-xl text-navy">{t(locale, "bid.assistant")}</h2>
        <p className="mt-2 text-sm text-muted">{t(locale, "bid.assistIntro")}</p>
        <p className="mt-1 text-xs text-muted">{assistantConfigured() ? t(locale, "bid.engineAi") : t(locale, "bid.engineRules")}</p>
        {canWrite ? (
          <div className="mt-4">
            <ActionForm action={bidAssistAction} submitLabel={t(locale, "bid.runAssist")} variant="amber">
              <input type="hidden" name="bidId" value={bid.id} />
              <TextArea label={t(locale, "bid.pasteText")} name="text" rows={8} hint={t(locale, "bid.pasteHint")} />
              <CheckBox name="saveText" label={t(locale, "bid.saveText")} defaultChecked />
            </ActionForm>
          </div>
        ) : null}
        {assist && latestAssist ? (
          <div className="mt-6 border-t border-line pt-4 text-sm">
            <p className="note">{t(locale, "bid.draftWarning")}</p>
            {assist.warning ? <p className="alert mt-2">{assist.warning}</p> : null}
            <p className="mt-3 text-xs text-muted">
              {latestAssist.engine} · {formatPacific(locale, latestAssist.createdAt)} · {latestAssist.inputChars.toLocaleString("en-US")} chars
            </p>
            {assist.summary.headline ? <p className="mt-2 font-semibold">{assist.summary.headline}</p> : null}
            <List title={t(locale, "bid.keyDates")} rows={assist.summary.keyDates} />
            <List title={t(locale, "bid.licenses")} rows={assist.summary.licenses} />
            <List title={t(locale, "bid.bonds")} rows={assist.summary.bonds} />
            <List title={t(locale, "bid.notes")} rows={assist.summary.notes} />
            <List title={t(locale, "bid.quantities")} rows={assist.summary.quantities} />
            {assist.flags.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "bid.flags")}</p>
                <ul className="mt-2 space-y-2">
                  {assist.flags.map((flag) => (
                    <li key={flag.code} className="rounded-md border border-line p-3">
                      <p className="font-semibold">
                        {flag.topic} <span className="font-normal text-muted">· {flag.reference}</span>
                      </p>
                      <p className="mt-1">{flag.action}</p>
                      {flag.why ? <p className="mt-1 text-xs text-muted">{flag.why}</p> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {assist.items.length ? (
              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t(locale, "bid.draftItems")}</p>
                <ul className="mt-2 space-y-1">
                  {assist.items.map((item, index) => (
                    <li key={index} className="flex flex-wrap justify-between gap-2 border-b border-line py-1">
                      <span>
                        {item.description} · {formatQuantity(item.quantity)} {item.unit} × {formatMoney(item.unitPriceCents)}
                        <span className="block text-xs text-muted">{item.basis}</span>
                      </span>
                      <span className="font-semibold">{formatMoney(extensionCents(item.quantity, item.unitPriceCents))}</span>
                    </li>
                  ))}
                </ul>
                {canWrite ? (
                  <div className="mt-3">
                    <ActionForm action={bidDraftItemsAction} submitLabel={t(locale, "bid.addDrafts")} secondary>
                      <input type="hidden" name="bidId" value={bid.id} />
                      <input type="hidden" name="runId" value={latestAssist.id} />
                    </ActionForm>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      {canWrite ? (
        <section className="card mt-6">
          <h2 className="font-serif text-xl text-navy">{t(locale, "bid.award")}</h2>
          {bid.project ? (
            <p className="mt-2 text-sm">
              <Link className="underline" href={`/app/projects/${bid.project.id}`}>
                {bid.project.name}
              </Link>
            </p>
          ) : (
            <div className="mt-3">
              <ActionForm action={bidConvertAction} submitLabel={t(locale, "actions.create")}>
                <input type="hidden" name="bidId" value={bid.id} />
                <TextField label={t(locale, "fields.streetAddress")} name="streetAddress" required hint={t(locale, "bid.awardHint")} />
              </ActionForm>
            </div>
          )}
        </section>
      ) : null}
      {bid.notes ? <p className="mt-6 whitespace-pre-wrap text-sm text-muted">{bid.notes}</p> : null}
    </div>
  );
}
