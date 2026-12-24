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

export function safeInternalPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}
