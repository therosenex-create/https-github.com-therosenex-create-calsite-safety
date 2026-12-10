/**
 * Picks the client address from proxy headers. Netlify sets x-nf-client-connection-ip itself,
 * so it cannot be forged by the caller. The first X-Forwarded-For entry is caller-controlled and
 * is used only when no trusted header is present (local runs and other hosts).
 */
export function clientIpFrom(get: (name: string) => string | null | undefined): string {
  const raw =
    get("x-nf-client-connection-ip") ||
    get("cf-connecting-ip") ||
    get("x-real-ip") ||
    (get("x-forwarded-for") || "").split(",")[0] ||
    "";
  const clean = raw.trim().replace(/[^\d.a-fA-F:]/g, "").slice(0, 64);
  return clean || "unknown";
}
