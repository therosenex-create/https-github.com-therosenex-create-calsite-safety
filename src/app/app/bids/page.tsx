import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckBox, EnumOptions, PageHeader, SelectField, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { formatMoney, varianceFromEstimate } from "@/lib/bid-math";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listBids } from "@/lib/services/bids";
import { formatPacific, requestNow } from "@/lib/time";
import { bidCreateAction } from "@/server/actions";

const ownerTypes = ["PUBLIC_AGENCY", "SCHOOL_OR_COLLEGE", "SPECIAL_DISTRICT", "PRIVATE", "UNKNOWN"] as const;
const openStatuses = new Set(["TRACKING", "PREPARING", "SUBMITTED"]);


export default async function BidsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const canWrite = actor.role !== "WORKER";
  const bids = await listBids(actor);
  const now = requestNow();
  const open = bids.filter((bid) => openStatuses.has(bid.status));
  const closed = bids.filter((bid) => !openStatuses.has(bid.status));
  const renderBid = (bid: (typeof bids)[number]) => {
    const variance = bid.totals.totalBaseBidCents > 0 ? varianceFromEstimate(bid.totals.totalBaseBidCents, bid.engineerEstimateCents) : null;
    const daysLeft = Math.ceil((bid.dueAt.getTime() - now) / (24 * 60 * 60 * 1000));
    return (
      <li key={bid.id} className="card text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link className="font-semibold underline" href={`/app/bids/${bid.id}`}>
              {bid.title}
            </Link>
            <p className="text-muted">
              {bid.agencyName} · {bid.bidNumber}
            </p>
          </div>
          <StatusPill tone={bid.status === "AWARDED" ? "ok" : openStatuses.has(bid.status) && daysLeft <= 7 ? "due" : "neutral"}>
            {t(locale, `enum.BidStatus.${bid.status}`)}
          </StatusPill>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted">{t(locale, "bid.due")}</dt>
            <dd className="font-semibold">{formatPacific(locale, bid.dueAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "bid.sheet")}</dt>
            <dd className="font-semibold">{formatMoney(bid.totals.totalBaseBidCents)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "bid.estimate")}</dt>
            <dd>
              {formatMoney(bid.engineerEstimateCents)}
              {variance !== null ? ` (${variance > 0 ? "+" : ""}${variance}%)` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{t(locale, "bid.addenda")}</dt>
            <dd className={bid.openAddenda ? "font-semibold text-amber" : ""}>
              {bid.addenda.length}
              {bid.openAddenda ? ` · ${bid.openAddenda} ${t(locale, "bid.openAddenda")}` : ""}
            </dd>
          </div>
        </dl>
        {bid.project ? (
          <p className="mt-2">
            <Link className="underline" href={`/app/projects/${bid.project.id}`}>
              {bid.project.name}
            </Link>
          </p>
        ) : null}
      </li>
    );
  };
  return (
    <div>
      <PageHeader title={t(locale, "nav.bids")} subtitle={t(locale, "bid.intro")} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Link className="btn-secondary" href="/app/bids/prequal">
          {t(locale, "bid.prequal")}
        </Link>
      </div>
      <h2 className="font-serif text-xl text-navy">{t(locale, "bid.upcoming")}</h2>
      <ul className="mt-3 space-y-3">
        {open.length === 0 ? <li className="text-sm text-muted">{t(locale, "common.none")}</li> : null}
        {open.map(renderBid)}
      </ul>
      {closed.length ? (
        <>
          <h2 className="mt-8 font-serif text-xl text-navy">{t(locale, "bid.closed")}</h2>
          <ul className="mt-3 space-y-3">{closed.map(renderBid)}</ul>
        </>
      ) : null}
      {canWrite ? (
        <section className="card mt-8">
          <h2 className="mb-4 font-serif text-xl text-navy">{t(locale, "bid.new")}</h2>
          <ActionForm action={bidCreateAction} submitLabel={t(locale, "actions.create")}>
            <TextField label={t(locale, "fields.agencyName")} name="agencyName" required hint="Kern High School District, City of Fresno, Caltrans District 6" />
            <SelectField label={t(locale, "fields.ownerType")} name="ownerType" defaultValue="PUBLIC_AGENCY">
              <EnumOptions locale={locale} group="OwnerType" values={ownerTypes} />
            </SelectField>
            <TextField label={t(locale, "fields.bidNumber")} name="bidNumber" required />
            <TextField label={t(locale, "fields.title")} name="title" required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "fields.city")} name="city" />
              <TextField label={t(locale, "fields.county")} name="county" />
              <TextField label={t(locale, "fields.dueAt")} name="dueAt" type="datetime-local" required />
              <TextField label={t(locale, "fields.prebidAt")} name="prebidAt" type="datetime-local" />
            </div>
            <CheckBox name="prebidMandatory" label={t(locale, "bid.prebidMandatory")} />
            <TextField label={t(locale, "fields.portalUrl")} name="portalUrl" type="url" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "fields.engineerEstimate")} name="engineerEstimate" />
              <TextField label={t(locale, "fields.bidBondPercent")} name="bidBondPercent" defaultValue="10" />
            </div>
            <TextField label={t(locale, "fields.licenseClassRequired")} name="licenseClassRequired" hint="A, C-12, C-32" />
            <CheckBox name="dirRequired" label={t(locale, "bid.dir")} defaultChecked />
            <TextArea label={t(locale, "fields.notes")} name="notes" rows={3} />
          </ActionForm>
        </section>
      ) : null}
    </div>
  );
}
