import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { PrintFooter } from "@/components/print-footer";
import { extensionCents, formatMoney, formatQuantity } from "@/lib/bid-math";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { getBid } from "@/lib/services/bids";
import { formatDateOnly, formatPacific } from "@/lib/time";

export default async function BidPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  const view = await getBid(actor, id).catch((error) => {
    if (isAppError(error) && error.code === "not_found") notFound();
    throw error;
  });
  const { bid, totals } = view;
  const sections = [
    { kind: "BASE", rows: bid.items.filter((item) => item.kind === "BASE") },
    { kind: "ALLOWANCE", rows: bid.items.filter((item) => item.kind === "ALLOWANCE") },
    { kind: "ALTERNATE", rows: bid.items.filter((item) => item.kind === "ALTERNATE") },
  ].filter((section) => section.rows.length);
  return (
    <article className="mx-auto max-w-4xl bg-white p-6">
      <PrintButton label={t(locale, "actions.print")} />
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide">{actor.organizationName}</p>
      <h1 className="mt-1 font-serif text-2xl">{bid.title}</h1>
      <p className="text-sm">
        {bid.agencyName} · {bid.bidNumber} · {t(locale, "bid.due")}: {formatPacific(locale, bid.dueAt)}
      </p>
      <p className="note mt-3">{t(locale, "bid.printNote")}</p>
      {sections.map((section) => (
        <section key={section.kind} className="mt-5">
          <h2 className="font-semibold">{t(locale, `enum.BidItemKind.${section.kind}`)}</h2>
          <table className="mt-2 w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink">
                <th className="py-1 pr-2">{t(locale, "bid.itemNo")}</th>
                <th className="py-1 pr-2">{t(locale, "fields.description")}</th>
                <th className="py-1 pr-2">{t(locale, "bid.unit")}</th>
                <th className="py-1 pr-2 text-right">{t(locale, "bid.qty")}</th>
                <th className="py-1 pr-2 text-right">{t(locale, "bid.unitPrice")}</th>
                <th className="py-1 text-right">{t(locale, "bid.extension")}</th>
              </tr>
            </thead>
            <tbody>
              {section.rows.map((item) => (
                <tr key={item.id} className="border-b border-line">
                  <td className="py-1 pr-2">{item.itemNo}</td>
                  <td className="py-1 pr-2">{item.description}</td>
                  <td className="py-1 pr-2">{item.unit}</td>
                  <td className="py-1 pr-2 text-right">{formatQuantity(item.quantity)}</td>
                  <td className="py-1 pr-2 text-right">{formatMoney(item.unitPriceCents)}</td>
                  <td className="py-1 text-right">{formatMoney(extensionCents(item.quantity, item.unitPriceCents))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <section className="mt-6 text-sm">
        <h2 className="font-semibold">{t(locale, "bid.totals")}</h2>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {totals.steps.map((step) => (
              <tr key={step.label} className="border-b border-line align-top">
                <td className="py-1 pr-2">
                  {step.label}
                  <span className="block text-xs text-muted">{step.formula}</span>
                </td>
                <td className="py-1 text-right font-semibold">{formatMoney(step.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="mt-6 text-sm">
        <h2 className="font-semibold">{t(locale, "bid.addenda")}</h2>
        <ul className="mt-1 space-y-1">
          {bid.addenda.length === 0 ? <li>{t(locale, "common.none")}</li> : null}
          {bid.addenda.map((addendum) => (
            <li key={addendum.id}>
              #{addendum.number} · {formatDateOnly(locale, addendum.issuedOn)} ·{" "}
              {addendum.acknowledgedAt ? `${t(locale, "bid.acknowledged")} ${formatPacific(locale, addendum.acknowledgedAt)}` : "—"}
            </li>
          ))}
        </ul>
      </section>
      <PrintFooter locale={locale} demonstration={actor.isDemonstration} />
    </article>
  );
}
