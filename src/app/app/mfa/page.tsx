import { MfaPanel } from "@/components/mfa-panel";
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
      <MfaPanel
        enabled={status.enabled}
        secret={pending?.secret}
        url={pending?.url}
        secretLabel={t(locale, "mfa.secret")}
        codeLabel={t(locale, "auth.totp")}
        confirmLabel={t(locale, "mfa.confirm")}
        disableLabel={t(locale, "mfa.off")}
        onLabel={t(locale, "mfa.on")}
        confirmAction={confirmTotpAction}
        disableAction={disableTotpAction}
      />
    </div>
  );
}
