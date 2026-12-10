import type { ComplianceSummary } from "@/lib/services/monitoring";
import { t, type Locale } from "@/lib/i18n";
import { formatPacific } from "@/lib/time";

export function AttentionList({ summary, locale }: { summary: ComplianceSummary; locale: Locale }) {
  if (summary.attention.length === 0) return <p className="text-sm text-pine">{t(locale, "mon.clear")}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {summary.attention.map((key) => (
        <li key={key} className={key === "imminent_findings" ? "font-semibold text-clay" : "text-amber"}>
          {t(locale, `mon.att.${key}`)}
        </li>
      ))}
    </ul>
  );
}

export function SummaryGrid({ summary, locale }: { summary: ComplianceSummary; locale: Locale }) {
  const openFindings = Object.values(summary.findings).reduce((sum, value) => sum + (value ?? 0), 0);
  const tiles: [string, string | number][] = [
    ["mon.workers", summary.workers],
    ["mon.activeProjects", summary.activeProjects],
    ["mon.tailgates30", summary.tailgates30],
    ["mon.trainings30", summary.trainings30],
    ["mon.inspections90", summary.inspections90],
    ["mon.openFindings", openFindings],
    ["mon.overdue", summary.overdueActions],
    ["mon.incidents365", summary.incidentTotal],
    ["mon.openIncidents", summary.openIncidents],
  ];
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([key, value]) => (
          <div key={key} className="rounded-lg border border-line bg-white p-3">
            <p className="text-2xl font-semibold text-navy">{value}</p>
            <p className="text-xs text-muted">{t(locale, key)}</p>
          </div>
        ))}
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-xs text-muted">{t(locale, "mon.iipp")}</dt>
          <dd className="font-semibold">
            {t(locale, `enum.IippDisplay.${summary.iippVerifiedAt ? "VERIFIED" : summary.iippStatus}`)}
            {summary.iippRevision ? ` · ${summary.iippRevision}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t(locale, "mon.license")}</dt>
          <dd>
            {summary.org.cslbLicenseNumber ?? "—"}
            {summary.org.cslbClassification ? ` · ${summary.org.cslbClassification}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t(locale, "mon.dir")}</dt>
          <dd>{summary.org.dirRegistrationNumber ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t(locale, "mon.emr")}</dt>
          <dd>
            {summary.org.emrRate ?? "—"}
            {summary.org.emrYear ? ` (${summary.org.emrYear})` : ""}
          </dd>
        </div>
      </dl>
      {summary.incidentTotal > 0 ? (
        <p className="mt-3 text-sm">
          {Object.entries(summary.incidentsByType)
            .map(([type, count]) => `${t(locale, `enum.IncidentType.${type}`)}: ${count}`)
            .join(" · ")}
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted">
        {t(locale, "mon.computedAt")} {formatPacific(locale, summary.computedAt)}. {t(locale, "mon.selfReported")}
      </p>
    </div>
  );
}
