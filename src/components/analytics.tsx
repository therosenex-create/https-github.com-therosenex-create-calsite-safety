import { headers } from "next/headers";
import { analyticsEnabled, cloudflareAnalyticsToken } from "@/lib/analytics";

/** Renders nothing unless CLOUDFLARE_WEB_ANALYTICS_TOKEN is set on this deploy. */
export async function AnalyticsBeacon() {
  if (!analyticsEnabled()) return null;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const token = cloudflareAnalyticsToken();
  return (
    <script
      nonce={nonce}
      defer
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token })}
    />
  );
}
