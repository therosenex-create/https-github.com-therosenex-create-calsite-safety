/**
 * Cookieless analytics stays off until the Owner sets a token and approves the
 * privacy-policy line. Production, DNS, and Cloudflare settings are not changed
 * by this module.
 */
export function cloudflareAnalyticsToken() {
  return (process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN || "").trim();
}

export function analyticsEnabled() {
  return cloudflareAnalyticsToken().length > 0;
}
