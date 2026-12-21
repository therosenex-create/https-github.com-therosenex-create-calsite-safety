import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicFooter, PublicHeader, SkipLink } from "@/components/shell";
import { legacyRouteHidden } from "@/lib/feature-flags";
import { formatMoney } from "@/lib/bid-math";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";
import { listPublicSolicitations } from "@/lib/services/solicitations";
import { formatPacific } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Open public solicitations",
  description: "Open public works solicitations posted by agencies on FieldBrim.",
};

export default async function PublicBidsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  if (legacyRouteHidden("/bids")) notFound();
  const [locale, params] = await Promise.all([getLocale(), searchParams]);
  const rows = await listPublicSolicitations({ q: params.q });
  return (
    <>
      <SkipLink locale={locale} />
      <PublicHeader locale={locale} />
      <main id="content" className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="font-serif text-4xl text-navy">{t(locale, "public.bidsTitle")}</h1>
        <p className="mt-3 max-w-3xl text-muted">{t(locale, "public.bidsLead")}</p>
        <form className="mt-6 flex max-w-xl gap-2" method="get" role="search">
          <label className="flex-1">
            <span className="sr-only">{t(locale, "opp.search")}</span>
            <input className="input" name="q" defaultValue={params.q ?? ""} placeholder={t(locale, "opp.search")} />
          </label>
          <button className="btn" type="submit">
            {t(locale, "common.search")}
          </button>
        </form>
        <div className="mt-6 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-sand text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">{t(locale, "public.agency")}</th>
                <th className="px-3 py-2">{t(locale, "fields.solicitationNumber")}</th>
                <th className="px-3 py-2">{t(locale, "fields.title")}</th>
                <th className="px-3 py-2">{t(locale, "fields.city")}</th>
                <th className="px-3 py-2">{t(locale, "common.due")}</th>
                <th className="px-3 py-2 text-right">{t(locale, "bid.estimate")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-muted">
                    {t(locale, "opp.empty")}
                  </td>
                </tr>
              ) : null}
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-3 py-2">{row.organization.name}</td>
                  <td className="px-3 py-2 font-mono text-xs">{row.number}</td>
                  <td className="px-3 py-2">
                    <p className="font-semibold">{row.title}</p>
                    {row.category ? <p className="text-xs text-muted">{row.category}</p> : null}
                  </td>
                  <td className="px-3 py-2">{[row.city, row.county].filter(Boolean).join(", ") || "—"}</td>
                  <td className="px-3 py-2">{formatPacific(locale, row.dueAt)}</td>
                  <td className="px-3 py-2 text-right">{formatMoney(row.engineerEstimateCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-sm">
          <Link className="font-semibold text-navy underline" href="/sign-up?type=contractor">
            {t(locale, "pricing.start")}
          </Link>
        </p>
      </main>
      <PublicFooter locale={locale} />
    </>
  );
}
