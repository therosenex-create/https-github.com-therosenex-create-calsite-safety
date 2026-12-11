import type { MetadataRoute } from "next";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://calsite-safety.netlify.app").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(process.env.CALSITE_BUILD_TIME || Date.now());
  return [
    { url: `${SITE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/pricing`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE}/bids`, lastModified, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE}/install`, lastModified, changeFrequency: "monthly", priority: 0.4 },
  ];
}
