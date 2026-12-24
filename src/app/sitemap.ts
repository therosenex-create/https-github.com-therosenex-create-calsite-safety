import type { MetadataRoute } from "next";

import { FEATURE_SLUGS } from "@/lib/feature-catalog";
import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { withLocalePrefix } from "@/lib/locale-path";
import { PUBLIC_ORIGIN } from "@/lib/seo";
import { siteUrl } from "@/lib/site-url";

const FALLBACK = "https://calsite-safety.netlify.app";

const marketingPaths = [
  "/",
  "/features",
  ...FEATURE_SLUGS.map((slug) => `/features/${slug}`),
  "/pricing",
  "/help",
  "/contact",
  "/demo",
  "/security",
  "/install",
  "/scope",
  "/privacy",
  "/terms",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const SITE = (await siteUrl()) ?? FALLBACK;
  const origin = SITE.includes("localhost") || SITE.includes("127.0.0.1") ? SITE : PUBLIC_ORIGIN;
  const lastModified = process.env.CALSITE_BUILD_TIME ? new Date(process.env.CALSITE_BUILD_TIME) : new Date("2026-12-24T00:00:00.000Z");
  const pages: MetadataRoute.Sitemap = [];
  for (const path of marketingPaths) {
    pages.push({ url: `${origin}${path === "/" ? "/" : path}`, lastModified, changeFrequency: path === "/" ? "weekly" : "monthly", priority: path === "/" ? 1 : 0.7 });
    pages.push({
      url: `${origin}${withLocalePrefix(path, "es")}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  if (legacyNonSafetyFeaturesEnabled()) {
    pages.splice(2, 0, { url: `${origin}/bids`, lastModified, changeFrequency: "daily", priority: 0.7 });
  }
  return pages;
}
