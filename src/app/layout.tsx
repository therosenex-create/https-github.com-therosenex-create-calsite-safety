import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
import { PRODUCT_DOMAIN, PRODUCT_NAME } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { getLocale } from "@/lib/session";
import "./globals.css";

const SITE_DESCRIPTION =
  "Construction safety records for contractors. English and Spanish on a phone at the jobsite. It does not give a compliance score or file with an agency.";

export const metadata: Metadata = {
  applicationName: PRODUCT_NAME,
  title: { default: PRODUCT_NAME, template: `%s · ${PRODUCT_NAME}` },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(`https://${PRODUCT_DOMAIN}`),
  openGraph: {
    title: PRODUCT_NAME,
    description: SITE_DESCRIPTION,
    siteName: PRODUCT_NAME,
    url: `https://${PRODUCT_DOMAIN}`,
    type: "website",
  },
  twitter: {
    card: "summary",
    title: PRODUCT_NAME,
    description: SITE_DESCRIPTION,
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
        {children}
        <PwaRegister updateLabel={t(locale, "pwa.update")} refreshLabel={t(locale, "pwa.refresh")} />
      </body>
    </html>
  );
}
