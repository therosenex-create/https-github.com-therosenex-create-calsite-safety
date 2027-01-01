import Link from "next/link";
import { requestNow } from "@/lib/time";
import type { Actor } from "@/lib/actor";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { t, type Locale } from "@/lib/i18n";
import { navFor, navGroupsFor, type NavItem } from "@/lib/navigation";
import { FieldOutbox } from "@/components/field-outbox";
import { NAV_ICONS } from "@/components/icons";
import { setLocaleAction, signOutAction } from "@/server/actions";

function BillingBanner({ actor, locale }: { actor: Actor; locale: Locale }) {
  const access = actor.access;
  const isAdmin = actor.role === "ADMIN";
  if (access.reason === "unenforced" || access.reason === "active") return null;
  if (access.reason === "trial" && access.trialEndsAt) {
    const days = Math.max(0, Math.ceil((access.trialEndsAt.getTime() - requestNow()) / 86_400_000));
    return (
      <p className="bg-champagne-50 px-4 py-2 text-center text-sm text-navy">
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
      {items.map(([href, key]) => {
        const Icon = NAV_ICONS[href];
        return (
          <li key={href}>
            <Link prefetch={false} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-navy hover:bg-champagne-50" href={href}>
              {Icon ? <Icon className="h-4 w-4 shrink-0 text-champagne-deep" /> : null}
              <span>{t(locale, key)}</span>
            </Link>
          </li>
        );
      })}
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
  const legacy = legacyNonSafetyFeaturesEnabled();
  const { primary, more } = navFor(actor.orgKind, legacy, actor.role);
  const groups = navGroupsFor(actor.orgKind, legacy, actor.role);
  const worker = actor.role === "WORKER";
  return (
    <div className="min-h-screen">
      <SkipLink locale={locale} />
      <header className="pwa-header sticky top-0 z-30 border-b border-white/10 bg-navy text-white shadow-lift">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <Link prefetch={false} href="/app" className="font-serif text-xl tracking-wide">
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
        {actor.isDemonstration ? <p className="bg-champagne-50 px-4 py-2 text-center text-sm text-ink">{t(locale, "demoBanner")}</p> : null}
      </header>
      <div className={`mx-auto flex max-w-7xl ${worker ? "" : "md:gap-2"}`}>
        <nav className="no-print hidden w-64 shrink-0 px-3 py-5 md:block" aria-label="Primary">
          <div className="sticky top-28 space-y-5 rounded-2xl border border-line/80 bg-white/90 p-3 shadow-card">
            {groups.map((group) => (
              <div key={group.labelKey}>
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-brand text-muted">{t(locale, group.labelKey)}</p>
                <NavLinks locale={locale} items={group.items} className="space-y-0.5" />
              </div>
            ))}
          </div>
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
      <nav className="pwa-tabbar no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur md:hidden" aria-label="Mobile">
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(primary.length + (more.length ? 1 : 0), 1)}, minmax(0, 1fr))` }}>
          {primary.map(([href, key]) => (
            <li key={href}>
              <Link prefetch={false} className="flex min-h-14 items-center justify-center px-1 text-center text-xs font-semibold text-navy" href={href}>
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
              <div className="absolute bottom-full right-2 z-40 mb-1 max-h-[70vh] w-64 overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-lift">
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

export function PublicFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="border-t border-line bg-navy text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm">
        <p className="font-serif text-2xl">{t(locale, "brand")}</p>
        <p className="mt-3 max-w-3xl leading-6 text-white/75">{t(locale, "footer.guardrail")}</p>
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-white/90">
          <Link className="underline" href="/features">
            {t(locale, "footer.features")}
          </Link>
          <Link className="underline" href="/pricing">
            {t(locale, "nav.pricing")}
          </Link>
          <Link className="underline" href="/help">
            {t(locale, "footer.help")}
          </Link>
          <Link className="underline" href="/contact">
            {t(locale, "footer.contact")}
          </Link>
          <Link className="underline" href="/demo">
            {t(locale, "nav.demo")}
          </Link>
          <Link className="underline" href="/security">
            {t(locale, "footer.security")}
          </Link>
          <Link className="underline" href="/privacy">
            {t(locale, "footer.privacy")}
          </Link>
          <Link className="underline" href="/terms">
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

export function PublicHeader({ locale }: { locale: Locale }) {
  return (
    <header className="pwa-header bg-navy text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="font-serif text-2xl tracking-wide">
          {t(locale, "brand")}
        </Link>
        <nav className="flex items-center gap-2" aria-label="Public">
          {legacyNonSafetyFeaturesEnabled() ? (
            <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href="/bids">
              {t(locale, "nav.publicBids")}
            </Link>
          ) : null}
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href="/features">
            {t(locale, "nav.features")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold md:flex" href="/pricing">
            {t(locale, "nav.pricing")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href="/help">
            {t(locale, "nav.help")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href="/contact">
            {t(locale, "nav.contact")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href="/demo">
            {t(locale, "nav.demo")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold lg:flex" href="/security">
            {t(locale, "nav.security")}
          </Link>
          <details className="relative md:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-md px-3 text-sm font-semibold">
              {t(locale, "nav.menu")}
            </summary>
            <div className="absolute right-0 z-40 mt-1 w-56 rounded-xl border border-line bg-white p-2 text-navy shadow-card">
              {legacyNonSafetyFeaturesEnabled() ? (
                <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/bids">{t(locale, "nav.publicBids")}</Link>
              ) : null}
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/features">{t(locale, "nav.features")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/pricing">{t(locale, "nav.pricing")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/help">{t(locale, "nav.help")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/contact">{t(locale, "nav.contact")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/demo">{t(locale, "nav.demo")}</Link>
              <Link className="block rounded-md px-3 py-2 text-sm font-semibold" href="/security">{t(locale, "nav.security")}</Link>
            </div>
          </details>
          <form action={setLocaleAction}>
            <input type="hidden" name="locale" value={locale === "es" ? "en" : "es"} />
            <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit">
              {locale === "es" ? "EN" : "ES"}
            </button>
          </form>
          <Link className="btn bg-champagne text-navy hover:bg-champagne-deep hover:text-white" href="/sign-in">
            {t(locale, "nav.signIn")}
          </Link>
        </nav>
      </div>
      <p className="bg-navy-800 px-4 py-2 text-center text-xs leading-5">{t(locale, "banner")}</p>
    </header>
  );
}
