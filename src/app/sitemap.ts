import type { MetadataRoute } from "next";

import { legacyNonSafetyFeaturesEnabled } from "@/lib/feature-flags";
import { siteUrl } from "@/lib/site-url";

// Same canonical origin as emailed links (AUTH_URL, APP_URL or Netlify URL).
// Public domain is fieldbrim.com. Until DNS cutover, the live host remains calsite-safety.netlify.app.
const FALLBACK = "https://calsite-safety.netlify.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const SITE = (await siteUrl()) ?? FALLBACK;
  const lastModified = new Date(process.env.CALSITE_BUILD_TIME || Date.now());
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/features`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/features/tailgates`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/features/iipp`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/features/inspections`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/features/training`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/features/incidents`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/features/organization-monitoring`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE}/pricing`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/help`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/contact`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE}/demo`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE}/security`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE}/install`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE}/terms`, lastModified, changeFrequency: "yearly", priority: 0.3 },
  ];
  if (legacyNonSafetyFeaturesEnabled()) {
    pages.splice(2, 0, { url: `${SITE}/bids`, lastModified, changeFrequency: "daily", priority: 0.7 });
  }
  return pages;
}
