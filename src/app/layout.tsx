import type { Metadata, Viewport } from "next";
import { AnalyticsBeacon } from "@/components/analytics";
import { JsonLd } from "@/components/json-ld";
import { PwaRegister } from "@/components/pwa-register";
import { PRODUCT_NAME } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { organizationJsonLd, PUBLIC_ORIGIN } from "@/lib/seo";
import { getLocale } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(PUBLIC_ORIGIN),
  applicationName: PRODUCT_NAME,
  title: { default: "FieldBrim | Construction Safety Software", template: `%s · ${PRODUCT_NAME}` },
  description:
    "FieldBrim is construction safety software for California contractors. Keep tailgates, IIPP records, inspections, training, incidents, and project safety files in one workspace. It does not give a compliance score or file with an agency.",
  openGraph: {
    siteName: PRODUCT_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: PRODUCT_NAME,
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B1F3A",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="font-sans antialiased">
        <JsonLd data={organizationJsonLd()} />
        {children}
        <PwaRegister updateLabel={t(locale, "pwa.update")} refreshLabel={t(locale, "pwa.refresh")} />
        <AnalyticsBeacon />
      </body>
    </html>
  );
}
