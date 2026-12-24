import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site-url";

// Same canonical origin as emailed links (AUTH_URL, APP_URL or Netlify URL).
// Public domain is fieldbrim.com. Until DNS cutover, the live host remains calsite-safety.netlify.app.
const FALLBACK = "https://calsite-safety.netlify.app";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const SITE = (await siteUrl()) ?? FALLBACK;
  const sitemapOrigin = SITE.includes("localhost") || SITE.includes("127.0.0.1") ? SITE : "https://fieldbrim.com";
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in app, kiosk links, auth pages and APIs are private or useless to crawlers.
      disallow: ["/app/", "/k/", "/api/", "/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/es/sign-in", "/es/sign-up", "/es/forgot-password", "/es/reset-password"],
    },
    sitemap: `${sitemapOrigin}/sitemap.xml`,
    host: sitemapOrigin,
  };
}
