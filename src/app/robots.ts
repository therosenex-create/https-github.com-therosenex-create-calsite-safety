import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/site-url";

// Same canonical origin as emailed links (AUTH_URL, APP_URL or Netlify URL).
const FALLBACK = "https://calsite-safety.netlify.app";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const SITE = (await siteUrl()) ?? FALLBACK;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in app, kiosk links, auth pages and APIs are private or useless to crawlers.
      disallow: ["/app/", "/k/", "/api/", "/sign-in", "/sign-up", "/forgot-password", "/reset-password"],
    },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
