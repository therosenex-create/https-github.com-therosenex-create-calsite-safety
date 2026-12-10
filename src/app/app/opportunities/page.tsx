import Link from "next/link";
import { PageHeader } from "@/components/fields";
import { StatusPill } from "@/components/status-pill";
import { formatMoney } from "@/lib/bid-math";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { listMyResponses, listOpportunities } from "@/lib/services/solicitations";
import { formatPacific } from "@/lib/time";
import { SOLICITATION_CATEGORIES } from "@/lib/validation";

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<{ q?: string; county?: string; category?: string }> }) {
  const [actor, locale, filters] = await Promise.all([getActor(), getLocale(), searchParams]);
  const [rows, mine] = await Promise.all([listOpportunities(actor, filters), listMyResponses(actor)]);
  return (
    <div>
      <PageHeader title={t(locale, "nav.opportunities")} subtitle={t(locale, "opp.intro")} />
      <form className="card mb-5 grid gap-3 sm:grid-cols-[1fr_12rem_14rem_auto]" method="get" role="search">
        <label className="block">
          <span className="sr-only">{t(locale, "opp.search")}</span>
          <input className="input" name="q" defaultValue={filters.q ?? ""} placeholder={t(locale, "opp.search")} />
        </label>
        <label className="block">
          <span className="sr-only">{t(locale, "fields.county")}</span>
          <input className="input" name="county" defaultValue={filters.county ?? ""} placeholder={t(locale, "fields.county")} />
        </label>
        <label className="block">
          <span className="sr-only">{t(locale, "fields.category")}</span>
          <select className="input" name="category" defaultValue={filters.category ?? ""}>
            <option value="">{t(locale, "fields.category")}</option>
            {SOLICITATION_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" type="submit">
          {t(locale, "common.search")}
        </button>
      </form>
      <ul className="space-y-3">
        {rows.length === 0 ? <li className="text-sm text-muted">{t(locale, "opp.empty")}</li> : null}
        {rows.map((row) => (
          <li key={row.id} className="card text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <Link className="font-semibold underline" href={`/app/opportunities/${row.id}`}>
                  {row.title}
                </Link>
                <p className="text-muted">
                  {row.organization.name} · {row.number}
                  {row.category ? ` · ${row.category}` : ""}
                </p>
              </div>
              {row.myStatus ? <StatusPill tone="ok">{t(locale, `enum.ResponseStatus.${row.myStatus}`)}</StatusPill> : null}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted">{t(locale, "common.due")}</dt>
                <dd className="font-semibold">{formatPacific(locale, row.dueAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t(locale, "bid.estimate")}</dt>
                <dd>{formatMoney(row.engineerEstimateCents)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t(locale, "fields.city")}</dt>
                <dd>{[row.city, row.county].filter(Boolean).join(", ") || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t(locale, "sol.planHolders")}</dt>
                <dd>
                  {row._count.responses} · {t(locale, "sol.addenda")} {row._count.addenda}
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      {mine.length ? (
        <section className="mt-8">
          <h2 className="font-serif text-xl text-navy">{t(locale, "opp.mine")}</h2>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white text-sm">
            {mine.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <Link className="underline" href={`/app/opportunities/${row.solicitation.id}`}>
                  {row.solicitation.organization.name} · {row.solicitation.number} — {row.solicitation.title}
                </Link>
                <StatusPill tone={row.status === "AWARDED" ? "ok" : "neutral"}>{t(locale, `enum.ResponseStatus.${row.status}`)}</StatusPill>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
