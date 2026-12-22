// Phase 0 scope trim. Out-of-scope construction-management features stay in the
// codebase and the database. This switch only hides them from navigation,
// routes, and public pages. Default is OFF. No rows, models, or migrations
// are removed when it is off.
//
// Turn the legacy surfaces back on with LEGACY_NON_SAFETY_FEATURES=true.
// Accepted on values: true, 1, on, yes (any case). Anything else, including
// unset, is off.
//
// ComplianceShare monitoring (/app/contractors, /app/sharing) is safety
// reporting and is not in this list. The EMR field stays on Settings.

import { AppError } from "./errors";

type Env = Record<string, string | undefined>;

/** Signed-in routes hidden while the switch is off. Child paths are included. */
export const LEGACY_APP_PREFIXES = [
  "/app/bids",
  "/app/opportunities",
  "/app/solicitations",
  "/app/public-works",
  "/app/contracts",
  "/app/licensing",
  "/app/permits",
  "/app/jurisdictions",
  "/app/local-rules",
] as const;

/** Public pages hidden while the switch is off. */
export const LEGACY_PUBLIC_PREFIXES = ["/bids"] as const;

export const LEGACY_ROUTE_PREFIXES = [...LEGACY_APP_PREFIXES, ...LEGACY_PUBLIC_PREFIXES] as const;

export function legacyNonSafetyFeaturesEnabled(env: Env = process.env): boolean {
  const value = env.LEGACY_NON_SAFETY_FEATURES?.trim().toLowerCase();
  return value === "true" || value === "1" || value === "on" || value === "yes";
}

function pathnameOf(path: string) {
  const withoutHash = path.split("#")[0] ?? path;
  return withoutHash.split("?")[0] ?? withoutHash;
}

export function isLegacyNonSafetyPath(path: string): boolean {
  const pathname = pathnameOf(path);
  return LEGACY_ROUTE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** True when this request should 404 because the legacy switch is off. */
export function legacyRouteHidden(path: string, env: Env = process.env): boolean {
  return !legacyNonSafetyFeaturesEnabled(env) && isLegacyNonSafetyPath(path);
}

/**
 * Server actions and services for hidden bid, solicitation, permit, contract,
 * and public-works surfaces call this. Pages already 404; the actions must
 * refuse the same way while the switch is off.
 */
export function assertLegacyFeaturesEnabled(env: Env = process.env): void {
  if (!legacyNonSafetyFeaturesEnabled(env)) {
    throw new AppError("not_found");
  }
}
