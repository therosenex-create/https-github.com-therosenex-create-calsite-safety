import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://calsite-safety.netlify.app").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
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
