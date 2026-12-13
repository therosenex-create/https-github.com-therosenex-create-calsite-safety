import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { CheckBox, PageHeader, SelectField, TextArea, TextField } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { can } from "@/lib/authz";
import { formatMoney } from "@/lib/bid-math";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listAgencySolicitations } from "@/lib/services/solicitations";
import { formatPacific } from "@/lib/time";
import { SOLICITATION_CATEGORIES } from "@/lib/validation";
import { solicitationCreateAction } from "@/server/platform-actions";

export default async function SolicitationsPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const rows = await listAgencySolicitations(actor);
  const canWrite = can(actor, "manage_solicitations") && actor.access.writable;
  return (
    <div>
      <PageHeader title={t(locale, "nav.solicitations")} subtitle={t(locale, "sol.intro")} />
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-sand text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2">{t(locale, "fields.solicitationNumber")}</th>
              <th className="px-3 py-2">{t(locale, "fields.title")}</th>
              <th className="px-3 py-2">{t(locale, "common.due")}</th>
              <th className="px-3 py-2">{t(locale, "common.status")}</th>
              <th className="px-3 py-2 text-right">{t(locale, "sol.planHolders")}</th>
              <th className="px-3 py-2 text-right">{t(locale, "sol.responses")}</th>
              <th className="px-3 py-2 text-right">{t(locale, "bid.estimate")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td className="px-3 py-4 text-muted" colSpan={7}>
                  {t(locale, "sol.empty")}
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="px-3 py-2 font-mono text-xs">{row.number}</td>
                <td className="px-3 py-2">
                  <Link className="font-semibold underline" href={`/app/solicitations/${row.id}`}>
                    {row.title}
                  </Link>
                  {row.category ? <p className="text-xs text-muted">{row.category}</p> : null}
                </td>
                <td className="px-3 py-2">{formatPacific(locale, row.dueAt)}</td>
                <td className="px-3 py-2">
                  <StatusPill tone={row.effective === "OPEN" ? "ok" : row.effective === "BIDS_DUE_PASSED" ? "due" : "neutral"}>
                    {t(locale, `enum.SolicitationStatus.${row.effective}`)}
                  </StatusPill>
                </td>
                <td className="px-3 py-2 text-right">{row.planHolders}</td>
                <td className="px-3 py-2 text-right">{row.submitted}</td>
                <td className="px-3 py-2 text-right">{formatMoney(row.engineerEstimateCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canWrite ? (
        <section className="card mt-8">
          <h2 className="mb-4 font-serif text-xl text-navy">{t(locale, "sol.new")}</h2>
          <ActionForm action={solicitationCreateAction} submitLabel={t(locale, "actions.create")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "fields.solicitationNumber")} name="solicitationNumber" required hint="PW-2027-014" />
              <SelectField label={t(locale, "sol.f.category")} name="category" defaultValue="">
                <option value="">—</option>
                {SOLICITATION_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextField label={t(locale, "fields.title")} name="title" required hint="2027 Districtwide Asphalt Maintenance, Slurry Seal and Striping" />
            <TextArea label={t(locale, "sol.f.description")} name="description" rows={6} required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "fields.city")} name="city" />
              <TextField label={t(locale, "fields.county")} name="county" />
              <TextField label={t(locale, "fields.dueAt")} name="dueAt" type="datetime-local" required />
              <TextField label={t(locale, "fields.prebidAt")} name="prebidAt" type="datetime-local" />
            </div>
            <CheckBox name="prebidMandatory" label={t(locale, "bid.prebidMandatory")} />
            <TextField label={t(locale, "fields.prebidLocation")} name="prebidLocation" />
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField label={t(locale, "fields.engineerEstimate")} name="engineerEstimate" hint="$485,000" />
              <TextField label={t(locale, "fields.bidBondPercent")} name="bidBondPercent" defaultValue="10" />
              <TextField label={t(locale, "fields.maxEmr")} name="maxEmr" hint="1.25" />
            </div>
            <TextField label={t(locale, "fields.licenseClassRequired")} name="licenseClassRequired" hint="A or C-12" />
            <CheckBox name="dirRequired" label={t(locale, "bid.dir")} defaultChecked />
            <CheckBox name="requireIipp" label={t(locale, "sol.requireIipp")} defaultChecked />
            <TextArea label={t(locale, "fields.safetyRequirements")} name="safetyRequirements" rows={4} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={t(locale, "fields.contactName")} name="contactName" />
              <TextField label={t(locale, "fields.contactEmail")} name="contactEmail" type="email" />
            </div>
          </ActionForm>
        </section>
      ) : null}
    </div>
  );
}
