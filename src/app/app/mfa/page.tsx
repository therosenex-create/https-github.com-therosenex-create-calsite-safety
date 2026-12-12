import { ActionForm } from "@/components/action-form";
import { TextField } from "@/components/fields";
import { t } from "@/lib/i18n";
import { getActor, getLocale } from "@/lib/session";
import { startTotp, totpStatus } from "@/lib/services/mfa";
import { confirmTotpAction, disableTotpAction } from "@/server/mfa-actions";
import { redirect } from "next/navigation";

export default async function MfaPage() {
  const [actor, locale] = await Promise.all([getActor(), getLocale()]);
  if (actor.role !== "ADMIN") redirect("/app");
  const status = await totpStatus(actor);
  const pending = status.enabled ? null : await startTotp(actor);
  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-serif text-3xl text-navy">{t(locale, "mfa.title")}</h1>
      <p className="mt-3 text-sm">{t(locale, "mfa.lead")}</p>
      {pending ? (
        <div className="card mt-6">
          <p className="text-sm text-muted">{t(locale, "mfa.secret")}</p>
          <p className="mt-1 break-all font-mono text-sm">{pending.secret}</p>
          <p className="mt-3 break-all text-xs text-muted">{pending.url}</p>
          <div className="mt-4">
            <ActionForm action={confirmTotpAction} submitLabel={t(locale, "mfa.confirm")}>
              <TextField label={t(locale, "auth.totp")} name="code" autoComplete="one-time-code" required />
            </ActionForm>
          </div>
        </div>
      ) : (
        <div className="card mt-6">
          <p>{t(locale, "mfa.on")}</p>
          <div className="mt-4">
            <ActionForm action={disableTotpAction} submitLabel={t(locale, "mfa.off")} variant="secondary">
              <TextField label={t(locale, "auth.totp")} name="code" autoComplete="one-time-code" required />
            </ActionForm>
          </div>
        </div>
      )}
    </div>
  );
}
