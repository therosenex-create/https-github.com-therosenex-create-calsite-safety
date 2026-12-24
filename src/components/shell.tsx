import Link from "next/link";
import { headers } from "next/headers";
import { requestNow } from "@/lib/time";
import type { Actor } from "@/lib/actor";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t, type Locale } from "@/lib/i18n";
import { isMarketingPath, stripLocalePrefix, withLocalePrefix } from "@/lib/locale-path";
import { navFor, type NavItem } from "@/lib/navigation";
import { FieldOutbox } from "@/components/field-outbox";
import { setLocaleAction, signOutAction } from "@/server/actions";

function BillingBanner({ actor, locale }: { actor: Actor; locale: Locale }) {
  const access = actor.access;
  const isAdmin = actor.role === "ADMIN";
  if (access.reason === "unenforced" || access.reason === "active") return null;
  if (access.reason === "trial" && access.trialEndsAt) {
    const days = Math.max(0, Math.ceil((access.trialEndsAt.getTime() - requestNow()) / 86_400_000));
    return (
      <p className="bg-[#eef3fb] px-4 py-2 text-center text-sm text-navy">
        {t(locale, "billing.trialBanner")} · {days} {t(locale, "billing.daysLeft")}
        {isAdmin ? (
          <>
            {" · "}
            <Link className="font-semibold underline" href="/app/billing">
              {t(locale, "nav.billing")}
            </Link>
          </>
        ) : null}
      </p>
    );
  }
  const text = access.reason === "past_due" ? t(locale, "billing.pastDue") : t(locale, "billing.readOnly");
  return (
    <p className="bg-[#fbeaea] px-4 py-2 text-center text-sm font-semibold text-ink" role="status">
      {text}
      {isAdmin ? (
        <>
          {" "}
          <Link className="underline" href="/app/billing">
            {t(locale, "nav.billing")}
          </Link>
        </>
      ) : null}
    </p>
  );
}

function NavLinks({ locale, items, className }: { locale: Locale; items: readonly NavItem[]; className: string }) {
  return (
    <ul className={className}>
      {items.map(([href, key]) => (
        <li key={href}>
          <Link className="block rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/10" href={href}>
            {t(locale, key)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SkipLink({ locale }: { locale: Locale }) {
  return (
    <a className="sr-only focus:not-sr-only focus-visible:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:px-3 focus:py-2" href="#content">
      {t(locale, "nav.skip")}
    </a>
  );
}

export function Shell({ actor, locale, children }: { actor: Actor; locale: Locale; children: React.ReactNode }) {
  const { primary, more } = navFor(actor.orgKind, legacyNonSafetyFeaturesEnabled(), actor.role);
  return (
    <div className="min-h-screen">
      <SkipLink locale={locale} />
      <header className="pwa-header sticky top-0 z-30 border-b border-white/10 bg-navy text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <Link href="/app" className="font-serif text-xl">
              {t(locale, "brand")}
            </Link>
            <p className="text-xs text-white/70">
              {actor.organizationName} · {t(locale, `enum.OrgKind.${actor.orgKind}`)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <form action={setLocaleAction} className="flex gap-1">
              <input type="hidden" name="locale" value="en" />
              <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit" aria-pressed={locale === "en"}>
                EN
              </button>
            </form>
            <form action={setLocaleAction}>
              <input type="hidden" name="locale" value="es" />
              <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit" aria-pressed={locale === "es"}>
                ES
              </button>
            </form>
            <form action={signOutAction}>
              <button className="btn bg-white text-navy hover:bg-sand" type="submit">
                {t(locale, "nav.signOut")}
              </button>
            </form>
          </div>
        </div>
        <p className="bg-navy-800 px-4 py-2 text-center text-xs leading-5 text-white/90">{t(locale, "banner")}</p>
        <BillingBanner actor={actor} locale={locale} />
        {actor.isDemonstration ? <p className="bg-[#f8f1de] px-4 py-2 text-center text-sm text-ink">{t(locale, "demoBanner")}</p> : null}
      </header>
      <div className="mx-auto flex max-w-6xl">
        <nav className="no-print hidden w-52 shrink-0 p-4 md:block" aria-label="Primary">
          <NavLinks locale={locale} items={[...primary, ...more]} className="space-y-1 text-navy" />
        </nav>
        <main id="content" className="min-w-0 flex-1 px-4 py-6 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-10">
          {actor.orgKind === "CONTRACTOR" ? (
            <FieldOutbox
              organizationId={actor.organizationId}
              userId={actor.userId}
              waitingLabel={t(locale, "offline.waiting")}
              syncingLabel={t(locale, "offline.syncing")}
              syncedLabel={t(locale, "offline.synced")}
              failedLabel={t(locale, "offline.failed")}
              retryLabel={t(locale, "offline.retry")}
            />
          ) : null}
          {children}
        </main>
      </div>
      <nav className="pwa-tabbar no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden" aria-label="Mobile">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(primary.length + (more.length ? 1 : 0), 1)}, minmax(0, 1fr))` }}>
          {primary.map(([href, key]) => (
            <li key={href}>
              <Link className="flex min-h-14 items-center justify-center px-1 text-center text-xs font-semibold text-navy" href={href}>
                {t(locale, key)}
              </Link>
            </li>
          ))}
          {more.length ? (
          <li className="relative">
            <details>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-center text-xs font-semibold text-navy">
                {t(locale, "nav.more")}
              </summary>
              <div className="absolute bottom-full right-2 z-40 mb-1 w-56 max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-white p-2 shadow-card">
                <NavLinks locale={locale} items={more} className="text-navy" />
              </div>
            </details>
          </li>
          ) : null}
        </ul>
      </nav>
    </div>
  );
}

function publicHref(locale: Locale, path: string) {
  return withLocalePrefix(path, locale);
}

export function PublicFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="border-t border-line bg-sand">
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted">
        <p className="max-w-3xl leading-6">{t(locale, "footer.guardrail")}</p>
        <p className="mt-3 max-w-3xl leading-6">
          <Link className="font-semibold text-navy underline" href={publicHref(locale, "/scope")}>
            {t(locale, "footer.scope")}
          </Link>
        </p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          <Link className="underline" href={publicHref(locale, "/features")}>
            {t(locale, "footer.features")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/demo")}>
            {t(locale, "nav.demo")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/help")}>
            {t(locale, "footer.help")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/contact")}>
            {t(locale, "footer.contact")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/security")}>
            {t(locale, "footer.security")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/privacy")}>
            {t(locale, "footer.privacy")}
          </Link>
          <Link className="underline" href={publicHref(locale, "/terms")}>
            {t(locale, "footer.terms")}
          </Link>
          <a className="underline" href={`mailto:${PRIVACY_EMAIL}`}>
            {PRIVACY_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
}

export async function PublicHeader({ locale }: { locale: Locale }) {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") ?? "/";
  const search = headerList.get("x-search") ?? "";
  const bare = stripLocalePrefix(pathname);
  const nextLocale = locale === "es" ? "en" : "es";
  const nextPath = `${isMarketingPath(pathname) ? withLocalePrefix(bare, nextLocale) : pathname}${search}`;
  return (
    <header className="pwa-header bg-navy text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 md:py-4">
        <Link href={publicHref(locale, "/")} className="font-serif text-2xl">
          {t(locale, "brand")}
        </Link>
        <nav className="flex items-center gap-2" aria-label="Public">
          {legacyNonSafetyFeaturesEnabled() ? (
            <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href="/bids">
              {t(locale, "nav.publicBids")}
            </Link>
          ) : null}
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href={publicHref(locale, "/features")}>
            {t(locale, "nav.features")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href={publicHref(locale, "/pricing")}>
            {t(locale, "nav.pricing")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href={publicHref(locale, "/help")}>
            {t(locale, "nav.help")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href={publicHref(locale, "/contact")}>
            {t(locale, "nav.contact")}
          </Link>
          <details className="relative lg:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md px-3 text-sm font-semibold">
              {t(locale, "nav.menu")}
            </summary>
            <div className="absolute right-0 z-40 mt-1 w-56 rounded-lg border border-line bg-white p-2 text-navy shadow-card">
              {legacyNonSafetyFeaturesEnabled() ? (
                <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/bids">{t(locale, "nav.publicBids")}</Link>
              ) : null}
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/features")}>{t(locale, "nav.features")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/pricing")}>{t(locale, "nav.pricing")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/demo")}>{t(locale, "nav.demo")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/help")}>{t(locale, "nav.help")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/contact")}>{t(locale, "nav.contact")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href={publicHref(locale, "/security")}>{t(locale, "nav.security")}</Link>
            </div>
          </details>
          <form action="/locale" method="post">
            <input type="hidden" name="locale" value={nextLocale} />
            <input type="hidden" name="next" value={nextPath} />
            <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit">
              {locale === "es" ? "EN" : "ES"}
            </button>
          </form>
          <Link className="hidden min-h-11 items-center rounded-md bg-orange px-3 text-sm font-semibold text-white hover:bg-orange-deep sm:inline-flex" href={publicHref(locale, "/demo")}>
            {t(locale, "nav.demo")}
          </Link>
          <Link className="btn bg-white text-navy" href={publicHref(locale, "/sign-in")}>
            {t(locale, "nav.signIn")}
          </Link>
        </nav>
      </div>
    </header>
  );
}
