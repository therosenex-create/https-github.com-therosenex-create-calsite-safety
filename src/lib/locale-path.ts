import type { Locale } from "@/lib/i18n";

/** Public marketing paths that have a Spanish URL under /es. App routes stay cookie-only. */
export const MARKETING_PATHS = [
  "/",
  "/features",
  "/pricing",
  "/help",
  "/contact",
  "/demo",
  "/security",
  "/install",
  "/privacy",
  "/terms",
  "/scope",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
] as const;

export function isSpanishPath(pathname: string) {
  return pathname === "/es" || pathname.startsWith("/es/");
}

export function stripLocalePrefix(pathname: string) {
  if (pathname === "/es") return "/";
  if (pathname.startsWith("/es/")) {
    const rest = pathname.slice(3);
    return rest.startsWith("/") ? rest : `/${rest}`;
  }
  return pathname || "/";
}

export function withLocalePrefix(pathname: string, locale: Locale) {
  const [path, query] = pathname.split("?");
  const bare = stripLocalePrefix(path || "/");
  const prefixed = locale !== "es" ? bare : bare === "/" ? "/es" : `/es${bare}`;
  return query ? `${prefixed}?${query}` : prefixed;
}

export function isMarketingPath(pathname: string) {
  const bare = stripLocalePrefix(pathname.split("?")[0] || "/");
  if ((MARKETING_PATHS as readonly string[]).includes(bare)) return true;
  return bare.startsWith("/features/");
}

function isSafeInternalPath(value: string, allowQuerySpace = false) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return false;
  // Browsers strip tabs and other controls before parsing a Location header.
  if (/[\u0000-\u001F\u007F]/.test(value)) return false;
  const queryAt = value.indexOf("?");
  const path = queryAt === -1 ? value : value.slice(0, queryAt);
  const query = queryAt === -1 ? "" : value.slice(queryAt + 1);
  // A raw space cannot go in a Location header. A decoded %20 in the query is ordinary text.
  if (/\s/.test(path)) return false;
  if (!allowQuerySpace && /\s/.test(query)) return false;
  return true;
}

export function safeInternalPath(value: string) {
  if (!isSafeInternalPath(value)) return "/";
  try {
    const decoded = decodeURIComponent(value);
    if (decoded !== value && !isSafeInternalPath(decoded, true)) return "/";
  } catch {
    return "/";
  }
  return value;
}
