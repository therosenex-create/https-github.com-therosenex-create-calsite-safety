import Link from "next/link";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";

export default async function AppNotFound() {
  const locale = await getLocale();
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="font-serif text-3xl text-navy">{t(locale, "notFound.appTitle")}</h1>
      <p className="mt-2 text-sm text-muted">{t(locale, "notFound.appBody")}</p>
      <p className="mt-2 text-sm text-muted">{t(locale, "notFound.forbidden")}</p>
      <Link className="btn mt-6" href="/app">
        {t(locale, "notFound.back")}
      </Link>
    </main>
  );
}
