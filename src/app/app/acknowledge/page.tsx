import Link from "next/link";
import { redirect } from "next/navigation";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { acknowledgmentListLabel, listPendingAcknowledgments } from "@/lib/services/acknowledgments";

export default async function AcknowledgeListPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.role !== "WORKER") redirect("/app");
  const items = await listPendingAcknowledgments(actor);
  const waiting = items.filter((item) => !item.acknowledged);
  return (
    <div>
      <h1 className="font-serif text-3xl text-navy">{t(locale, "ack.title")}</h1>
      <p className="mt-2 max-w-3xl text-sm text-muted">{t(locale, "ack.intro")}</p>
      <ul className="mt-6 space-y-3">
        {waiting.length === 0 ? <li className="text-sm text-muted">{t(locale, "ack.none")}</li> : null}
        {waiting.map((item) => (
          <li key={`${item.kind}-${item.recordId}`}>
            <Link
              href={`/app/acknowledge/${item.kind}/${item.recordId}`}
              className="flex min-h-14 w-full items-center rounded-md bg-navy px-4 text-lg font-semibold text-white"
            >
              {acknowledgmentListLabel(locale, item.kind, item.title)}
            </Link>
          </li>
        ))}
      </ul>
      {items.some((item) => item.acknowledged) ? (
        <section className="mt-8">
          <h2 className="font-serif text-2xl text-navy">{t(locale, "ack.done")}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {items.filter((item) => item.acknowledged).map((item) => (
              <li key={`${item.kind}-${item.recordId}-done`}>
                {acknowledgmentListLabel(locale, item.kind, item.title)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
