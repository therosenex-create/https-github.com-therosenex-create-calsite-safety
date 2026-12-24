import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { acknowledgmentDetailHeading, acknowledgmentTypeAddsInfo, getAcknowledgmentTarget } from "@/lib/services/acknowledgments";
import { displayStoredText } from "@/lib/stored-text";
import { acknowledgeRecordAction } from "@/server/ack-actions";

export default async function AcknowledgeDetailPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.role !== "WORKER") redirect("/app");
  const target = await getAcknowledgmentTarget(actor, kind, id).catch((error) => {
    if (isAppError(error) && error.code === "not_found") notFound();
    throw error;
  });
  return (
    <div className="space-y-4">
      <p className="text-sm">
        <Link href="/app/acknowledge">{t(locale, "ack.title")}</Link>
      </p>
      <h1 className="font-serif text-3xl text-navy">{acknowledgmentDetailHeading(locale, target.kind, target.title)}</h1>
      {acknowledgmentTypeAddsInfo(locale, target.kind, target.title) ? (
        <p className="text-sm text-muted">{t(locale, `ack.kind.${target.kind}`)}</p>
      ) : null}
      <p className="whitespace-pre-wrap text-base">{displayStoredText(locale, target.summary)}</p>
      <p className="note">{t(locale, "ack.note")}</p>
      {target.acknowledged ? (
        <p className="note">{t(locale, "ack.already")}</p>
      ) : (
        <ActionForm action={acknowledgeRecordAction} submitLabel={t(locale, "ack.submit")} wide>
          <input type="hidden" name="kind" value={target.kind} />
          <input type="hidden" name="recordId" value={target.recordId} />
          <label className="flex min-h-14 items-start gap-3 text-base">
            <input className="mt-1 h-6 w-6" type="checkbox" name="confirmed" value="yes" required />
            <span>{t(locale, "ack.confirm")}</span>
          </label>
        </ActionForm>
      )}
    </div>
  );
}
