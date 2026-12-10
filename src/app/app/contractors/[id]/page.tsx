import Link from "next/link";
import { notFound } from "next/navigation";
import { AttentionList, SummaryGrid } from "@/components/compliance-summary";
import { PageHeader } from "@/components/fields";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getContractorSummary } from "@/lib/services/monitoring";

export default async function ContractorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  let data: Awaited<ReturnType<typeof getContractorSummary>>;
  try {
    data = await getContractorSummary(actor, id);
  } catch (error) {
    if (isAppError(error) && (error.code === "not_found" || error.code === "forbidden")) notFound();
    throw error;
  }
  const { summary } = data;
  return (
    <div>
      <p className="mb-2 text-sm">
        <Link className="underline" href="/app/contractors">
          ← {t(locale, "nav.contractors")}
        </Link>
      </p>
      <PageHeader title={summary.org.name} subtitle={t(locale, "mon.selfReported")} />
      <section className="card">
        <h2 className="mb-2 font-serif text-xl text-navy">{t(locale, "mon.attention")}</h2>
        <AttentionList summary={summary} locale={locale} />
        <p className="mt-3 text-xs text-muted">{t(locale, "mon.noScore")}</p>
      </section>
      <section className="card mt-6">
        <SummaryGrid summary={summary} locale={locale} />
      </section>
    </div>
  );
}
