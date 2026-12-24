import type { Metadata } from "next";
import { PRODUCT_NAME, PRIVACY_EMAIL } from "@/lib/brand";
import type { Locale } from "@/lib/i18n";
import { withLocalePrefix } from "@/lib/locale-path";

/** Public marketing origin. Canonicals stay on fieldbrim.com even on deploy previews. */
export const PUBLIC_ORIGIN = "https://fieldbrim.com";

export const HOME_TITLE = "FieldBrim | Construction Safety Software for California Contractors";
export const HOME_TITLE_ES = "FieldBrim | Software de seguridad en construcción para contratistas de California";

export function absoluteUrl(path: string) {
  const normalized = path === "/" ? "/" : path.replace(/\/+$/, "") || "/";
  return `${PUBLIC_ORIGIN}${normalized === "/" ? "/" : normalized}`;
}

export function marketingMetadata(input: {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  absoluteTitle?: boolean;
}): Metadata {
  const englishPath = input.path === "/es" ? "/" : input.path.startsWith("/es/") ? input.path.slice(3) : input.path;
  const canonicalPath = withLocalePrefix(englishPath, input.locale);
  const englishUrl = absoluteUrl(englishPath);
  const spanishUrl = absoluteUrl(withLocalePrefix(englishPath, "es"));
  const title = input.absoluteTitle ? { absolute: input.title } : input.title;
  return {
    title,
    description: input.description,
    alternates: {
      canonical: absoluteUrl(canonicalPath),
      languages: {
        "en-US": englishUrl,
        "es-US": spanishUrl,
        "x-default": englishUrl,
      },
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: absoluteUrl(canonicalPath),
      siteName: PRODUCT_NAME,
      type: "website",
      locale: input.locale === "es" ? "es_US" : "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
    },
    robots: { index: true, follow: true },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: PRODUCT_NAME,
    url: PUBLIC_ORIGIN,
    email: PRIVACY_EMAIL,
    description: "Construction safety software for California contractors. FieldBrim keeps jobsite safety records. It does not give a compliance score or file with an agency.",
  };
}

export function softwareJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: PRODUCT_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: PUBLIC_ORIGIN,
    description: "Construction safety software for California contractors: tailgates, IIPP records, inspections, training, incidents, and consent-based organization monitoring.",
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: "59",
      highPrice: "1199",
      offerCount: 5,
    },
  };
}

export function offerJsonLd(offers: { name: string; price: string; description: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: PRODUCT_NAME,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    offers: offers.map((offer) => ({
      "@type": "Offer",
      name: offer.name,
      price: offer.price,
      priceCurrency: "USD",
      description: offer.description,
      url: absoluteUrl("/pricing"),
    })),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}
