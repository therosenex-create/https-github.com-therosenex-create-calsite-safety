import Link from "next/link";
import { AttentionList } from "@/components/compliance-summary";
import { StatusPill } from "@/components/status-pill";
import type { Actor } from "@/lib/actor";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t, type Locale } from "@/lib/i18n";
import { listMonitoredContractors } from "@/lib/services/monitoring";
import { getAgencyDashboard } from "@/lib/services/solicitations";
import { formatPacific } from "@/lib/time";

export async function AgencyDashboard({ actor, locale }: { actor: Actor; locale: Locale }) {
  const [dash, contractors] = await Promise.all([getAgencyDashboard(actor), listMonitoredContractors(actor)]);
  const needing = contractors.filter((row) => row.summary && row.summary.attention.length > 0);
  const legacy = legacyNonSafetyFeaturesEnabled();
  const solicitationCards = legacy
    ? ([
        [dash.open, "agency.openSolicitations", "/app/solicitations"],
        [dash.dueSoon, "agency.dueThisWeek", "/app/solicitations"],
        [dash.responses, "agency.responses", "/app/solicitations"],
      ] as const)
    : [];
  const cards = [
    ...solicitationCards,
    [dash.monitored, "agency.monitored", "/app/contractors"],
    [needing.length, "agency.attention", "/app/contractors"],
    [dash.pending, "agency.pending", "/app/contractors"],
  ] as const;
  return (
    <div>
      <section className="overflow-hidden rounded-2xl bg-navy px-5 py-6 text-white shadow-lift">
        <p className="text-[11px] font-semibold uppercase tracking-brand text-champagne">{t(locale, "dash.executive")}</p>
        <h1 className="mt-2 font-serif text-3xl">{t(locale, "agency.dashboard")}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-white/75">{t(locale, legacy ? "sol.intro" : "mon.intro")}</p>
      </section>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([count, key, href]) => (
          <Link key={key} href={href} className="kpi">
            <p className="font-serif text-4xl text-navy">{count}</p>
            <p className="mt-1 text-sm text-muted">{t(locale, key)}</p>
          </Link>
        ))}
      </div>
      {legacy ? <section className="mt-8">
        <h2 className="font-serif text-xl text-navy">{t(locale, "nav.solicitations")}</h2>
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white text-sm">
          {dash.upcoming.length === 0 ? <li className="px-3 py-3 text-muted">{t(locale, "sol.empty")}</li> : null}
          {dash.upcoming.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div>
                <Link className="font-semibold underline" href={`/app/solicitations/${row.id}`}>
                  {row.number} — {row.title}
                </Link>
                <p className="text-xs text-muted">
                  {t(locale, "common.due")} {formatPacific(locale, row.dueAt)} · {t(locale, "sol.planHolders")} {row._count.responses}
                </p>
              </div>
              <StatusPill tone={row.effective === "OPEN" ? "ok" : row.effective === "BIDS_DUE_PASSED" ? "due" : "neutral"}>
                {t(locale, `enum.SolicitationStatus.${row.effective}`)}
              </StatusPill>
            </li>
          ))}
        </ul>
      </section> : null}
      {needing.length ? (
        <section className="mt-8">
          <h2 className="font-serif text-xl text-navy">{t(locale, "agency.attention")}</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {needing.map((row) => (
              <li key={row.id} className="card text-sm">
                <Link className="font-semibold underline" href={`/app/contractors/${row.contractorOrgId}`}>
                  {row.contractor.name}
                </Link>
                <div className="mt-2">{row.summary ? <AttentionList summary={row.summary} locale={locale} /> : null}</div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
