import { notFound } from "next/navigation";
import { isAppError } from "@/lib/errors";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";
import { openPassport } from "@/lib/services/passport";
import { setLocaleAction } from "@/server/actions";
import { formatDateOnly } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function PassportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const locale = await getLocale();
  const view = await openPassport(token).catch((error) => {
    if (isAppError(error)) notFound();
    throw error;
  });
  return (
    <div className="mx-auto min-h-screen w-full max-w-[430px] px-4 py-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold uppercase tracking-wide text-navy">{t(locale, "brand")}</p>
        <div className="flex gap-1">
          <form action={setLocaleAction}>
            <input type="hidden" name="locale" value="en" />
            <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit" aria-pressed={locale === "en"}>EN</button>
          </form>
          <form action={setLocaleAction}>
            <input type="hidden" name="locale" value="es" />
            <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit" aria-pressed={locale === "es"}>ES</button>
          </form>
        </div>
      </div>
      <h1 className="mt-4 font-serif text-3xl leading-tight text-navy">{view.project.name}</h1>
      {view.project.code ? <p className="mt-2 text-base text-muted">{view.project.code}</p> : null}
      <p className="note mt-4">{t(locale, "passport.notProof")}</p>
      <h2 className="mt-6 font-serif text-2xl text-navy">{t(locale, "passport.title")}</h2>
      {view.items.length === 0 ? <p className="mt-3 text-sm">{t(locale, "passport.empty")}</p> : null}
      <ul className="mt-4 space-y-3">
        {view.items.map((item) => (
          <li key={`${item.kind}-${item.recordId}`} className="card">
            <p className="text-sm font-semibold">{t(locale, `passport.kind.${item.kind}`)}</p>
            <p className="mt-1">{item.label}</p>
            <p className="mt-1 text-sm text-muted">{formatDateOnly(locale, item.at)}</p>
            {item.status ? <p className="mt-1 text-sm">{t(locale, `enum.InspectionStatus.${item.status}`)}</p> : null}
            {item.openFindings !== null ? <p className="mt-1 text-sm">{t(locale, "passport.openFindings")} {item.openFindings}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
