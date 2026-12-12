import Link from "next/link";
import { requestNow } from "@/lib/time";
import type { Actor } from "@/lib/actor";
import { PRIVACY_EMAIL } from "@/lib/brand";
import { t, type Locale } from "@/lib/i18n";
import { setLocaleAction, signOutAction } from "@/server/actions";

type NavItem = readonly [string, string];

const contractorPrimary = [
  ["/app", "nav.dashboard"],
  ["/app/projects", "nav.projects"],
  ["/app/tailgates", "nav.tailgates"],
  ["/app/iipp", "nav.iipp"],
] as const;

const contractorMore = [
  ["/app/opportunities", "nav.opportunities"],
  ["/app/bids", "nav.bids"],
  ["/app/inspections", "nav.inspections"],
  ["/app/meetings", "nav.meetings"],
  ["/app/employees", "nav.people"],
  ["/app/training", "nav.training"],
  ["/app/incidents", "nav.incidents"],
  ["/app/documents", "nav.files"],
  ["/app/regulatory", "nav.requirements"],
  ["/app/regulatory/reviews", "nav.reviews"],
  ["/app/licensing", "nav.licensing"],
  ["/app/permits", "nav.permits"],
  ["/app/public-works", "nav.publicWorks"],
  ["/app/local-rules", "nav.localRules"],
  ["/app/packets", "nav.packets"],
  ["/app/contracts", "nav.contracts"],
  ["/app/heat", "nav.heat"],
  ["/app/smoke", "nav.smoke"],
  ["/app/jurisdictions", "nav.cities"],
  ["/app/guidance", "nav.guidance"],
  ["/app/sign", "nav.sign"],
  ["/app/sharing", "nav.sharing"],
  ["/app/billing", "nav.billing"],
  ["/app/settings", "nav.settings"],
  ["/install", "nav.install"],
] as const;

const agencyPrimary = [
  ["/app", "agency.dashboard"],
  ["/app/solicitations", "nav.solicitations"],
  ["/app/contractors", "nav.contractors"],
  ["/app/audit", "nav.audit"],
] as const;

const agencyMore = [
  ["/app/billing", "nav.billing"],
  ["/app/settings", "nav.settings"],
  ["/app/guidance", "nav.guidance"],
] as const;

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
  const isAgency = actor.orgKind === "AGENCY";
  const primary: readonly NavItem[] = isAgency ? agencyPrimary : contractorPrimary;
  const more: readonly NavItem[] = isAgency ? agencyMore : contractorMore;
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
          {children}
        </main>
      </div>
      <nav className="pwa-tabbar no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white md:hidden" aria-label="Mobile">
        <ul className="grid grid-cols-5">
          {primary.map(([href, key]) => (
            <li key={href}>
              <Link className="flex min-h-14 items-center justify-center px-1 text-center text-xs font-semibold text-navy" href={href}>
                {t(locale, key)}
              </Link>
            </li>
          ))}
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
        </ul>
      </nav>
    </div>
  );
}

export function PublicFooter({ locale }: { locale: Locale }) {
  return (
    <footer className="mx-auto flex max-w-5xl flex-wrap gap-x-4 gap-y-2 px-4 py-8 text-sm text-muted">
      <Link className="underline" href="/privacy">
        {t(locale, "footer.privacy")}
      </Link>
      <Link className="underline" href="/terms">
        {t(locale, "footer.terms")}
      </Link>
      <a className="underline" href={`mailto:${PRIVACY_EMAIL}`}>
        {PRIVACY_EMAIL}
      </a>
    </footer>
  );
}

export function PublicHeader({ locale }: { locale: Locale }) {
  return (
    <header className="pwa-header bg-navy text-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="font-serif text-2xl">
          {t(locale, "brand")}
        </Link>
        <nav className="flex items-center gap-2" aria-label="Public">
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold sm:flex" href="/bids">
            {t(locale, "nav.publicBids")}
          </Link>
          <Link className="hidden min-h-11 items-center rounded-md px-3 text-sm font-semibold sm:flex" href="/pricing">
            {t(locale, "nav.pricing")}
          </Link>
          <form action={setLocaleAction}>
            <input type="hidden" name="locale" value={locale === "es" ? "en" : "es"} />
            <button className="min-h-11 rounded-md px-3 text-sm font-semibold" type="submit">
              {locale === "es" ? "EN" : "ES"}
            </button>
          </form>
          <Link className="btn bg-white text-navy" href="/sign-in">
            {t(locale, "nav.signIn")}
          </Link>
        </nav>
      </div>
      <p className="bg-navy-800 px-4 py-2 text-center text-xs leading-5">{t(locale, "banner")}</p>
    </header>
  );
}
