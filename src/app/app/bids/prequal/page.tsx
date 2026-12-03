import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { PageHeader, TextArea, TextField } from "@/components/fields";
import { PrintButton } from "@/components/print-button";
import { PrintFooter } from "@/components/print-footer";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getPrequalPacket } from "@/lib/services/bids";
import { formatDateOnly, formatPacific } from "@/lib/time";
import { prequalProfileAction } from "@/server/actions";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-line py-2 sm:grid-cols-[16rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

export default async function PrequalPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const canWrite = actor.role !== "WORKER";
  const packet = await getPrequalPacket(actor);
  const { org } = packet;
  return (
    <div>
      <p className="no-print text-sm">
        <Link href="/app/bids">{t(locale, "nav.bids")}</Link>
      </p>
      <PageHeader title={t(locale, "bid.prequal")} subtitle={t(locale, "bid.prequalIntro")} />
      <PrintButton label={t(locale, "actions.print")} />
      {packet.gaps.length ? (
        <section className="note mt-4">
          <p className="font-semibold">{t(locale, "bid.gaps")}</p>
          <ul className="mt-1 list-disc pl-5">
            {packet.gaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="card mt-4 text-sm">
        <h2 className="font-serif text-xl text-navy">{org.legalName ?? org.name}</h2>
        <dl className="mt-2">
          <Row label="CSLB" value={`${org.cslbLicenseNumber ?? "—"}${org.cslbClassification ? ` · ${org.cslbClassification}` : ""} · ${t(locale, `enum.VerificationStatus.${org.cslbVerificationStatus}`)}`} />
          <Row label="DIR" value={`${org.dirRegistrationNumber ?? "—"} · ${t(locale, `enum.VerificationStatus.${org.dirVerificationStatus}`)}`} />
          <Row label={t(locale, "bid.emr")} value={org.emrRate !== null ? `${org.emrRate.toFixed(2)}${org.emrYear ? ` (${org.emrYear})` : ""}` : "—"} />
          <Row label={t(locale, "bid.bonding")} value={org.bondingNote ?? "—"} />
          <Row
            label={t(locale, "bid.iipp")}
            value={packet.latestRevision ? `${packet.latestRevision.title} · ${packet.latestRevision.revisionLabel} · ${formatPacific(locale, packet.latestRevision.createdAt)}${packet.latestRevision.annualReviewOn ? ` · ${formatDateOnly(locale, packet.latestRevision.annualReviewOn)}` : ""}` : "—"}
          />
          <Row label={t(locale, "bid.employees")} value={packet.employees} />
          <Row label={t(locale, "bid.openFindings")} value={packet.openFindings} />
          <Row label={t(locale, "bid.publicWorksProjects")} value={packet.publicWorksProjects} />
        </dl>
      </section>
      <section className="card mt-4 text-sm">
        <h2 className="font-serif text-xl text-navy">{t(locale, "bid.incidents")}</h2>
        <ul className="mt-2 space-y-1">
          {packet.incidentsByYear.length === 0 ? <li className="text-muted">{t(locale, "common.none")}</li> : null}
          {packet.incidentsByYear.map((row) => (
            <li key={row.year}>
              <strong>{row.year}</strong>: {row.total} {t(locale, "bid.total")} · {row.injuries} {t(locale, "bid.injuries")} · {row.nearMiss} {t(locale, "bid.nearMiss")}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">OSHA 300/300A logs are the record of reference for recordable cases. These counts are the incidents entered in this app.</p>
      </section>
      <section className="card mt-4 text-sm">
        <h2 className="font-serif text-xl text-navy">{t(locale, "bid.training")}</h2>
        <ul className="mt-2 space-y-1">
          {packet.training.length === 0 ? <li className="text-muted">{t(locale, "common.none")}</li> : null}
          {packet.training.map((row) => (
            <li key={row.topic}>
              {row.topic}: {row.people} {t(locale, "bid.people")}
              {row.expired ? ` · ${row.expired} ${t(locale, "bid.expired")}` : ""}
            </li>
          ))}
        </ul>
      </section>
      {canWrite ? (
        <section className="card no-print mt-4">
          <ActionForm action={prequalProfileAction} submitLabel={t(locale, "actions.save")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "bid.emr")} name="emrRate" defaultValue={org.emrRate !== null ? String(org.emrRate) : ""} hint="0.85" />
              <TextField label={t(locale, "bid.emrYear")} name="emrYear" defaultValue={org.emrYear ? String(org.emrYear) : ""} />
            </div>
            <TextArea label={t(locale, "bid.bonding")} name="bondingNote" defaultValue={org.bondingNote} rows={2} />
          </ActionForm>
        </section>
      ) : null}
      <PrintFooter locale={locale} demonstration={actor.isDemonstration} />
    </div>
  );
}
