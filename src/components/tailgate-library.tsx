import { t, type Locale } from "@/lib/i18n";
import { TAILGATE_TOPICS, tailgateTopicCopy } from "@/lib/tailgate-topics";

export function TailgateLibrary({ locale }: { locale: Locale }) {
  return (
    <section className="mt-8">
      <h2 className="font-serif text-2xl text-navy">{t(locale, "tailgate.library")}</h2>
      <p className="note mt-3">{t(locale, "tailgate.libraryReview")}</p>
      <ul className="mt-4 space-y-3">
        {TAILGATE_TOPICS.map((topic) => {
          const copy = tailgateTopicCopy(locale, topic);
          return (
            <li key={topic.code} className="card">
              <p className="font-semibold text-navy">{copy.title}</p>
              <p className="mt-1 text-xs uppercase tracking-wide text-muted">{topic.citation}</p>
              {topic.reviewStatus === "PENDING_QUALIFIED_REVIEW" ? (
                <p className="mt-2 text-sm font-semibold text-clay">{t(locale, "tailgate.pendingReview")}</p>
              ) : null}
              <p className="mt-2 text-sm">
                <span className="font-semibold">{t(locale, "kiosk.hazards")}: </span>
                {copy.hazards}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">{t(locale, "tailgate.precautions")}: </span>
                {copy.precautions}
              </p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">{t(locale, "tailgate.ppe")}: </span>
                {copy.ppe}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
