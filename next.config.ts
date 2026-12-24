import type { NextConfig } from "next";
import { readFileSync } from "node:fs";
import { securityHeaders } from "./src/lib/security-headers";

// Inlined at build time so /api/health reports a version even when the host
// does not pass build variables to the server runtime.
const packageVersion = (JSON.parse(readFileSync("./package.json", "utf8")) as { version: string }).version;
const buildCommit = (process.env.COMMIT_REF || process.env.GIT_SHA || process.env.VERCEL_GIT_COMMIT_SHA || "").trim().slice(0, 12);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  compress: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  // Put <title> and <meta name="description"> in <head> for every client, not only known crawlers.
  // Link previews (Slack, Teams, SMS) and Lighthouse read only <head>.
  htmlLimitedBots: /.*/,
  env: {
    CALSITE_BUILD_VERSION: packageVersion,
    CALSITE_BUILD_COMMIT: buildCommit,
    CALSITE_BUILD_TIME: new Date().toISOString(),
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "9mb",
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          ...securityHeaders,
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/manifest.webmanifest",
        headers: [
          ...securityHeaders,
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/offline.html",
        headers: [
          ...securityHeaders,
          { key: "Content-Type", value: "text/html; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        source: "/marketing/:path*",
        headers: [
          ...securityHeaders,
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
