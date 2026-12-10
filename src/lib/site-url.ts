import { headers } from "next/headers";

/**
 * Base URL for links the app sends out. A configured URL wins so that a forged
 * Host header cannot redirect a reset email. Request headers are used only when
 * `allowRequestHost` is true (an admin viewing the link) or outside production.
 */
export async function siteUrl(options: { allowRequestHost?: boolean } = {}): Promise<string | null> {
  const configured = (process.env.AUTH_URL || process.env.APP_URL || process.env.URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (!options.allowRequestHost && process.env.NODE_ENV === "production") return null;
  const jar = await headers();
  const host = jar.get("x-forwarded-host") ?? jar.get("host");
  if (!host) return null;
  const proto = jar.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
