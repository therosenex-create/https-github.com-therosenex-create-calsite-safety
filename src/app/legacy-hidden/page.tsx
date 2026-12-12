import { notFound } from "next/navigation";

// Rewrite target for routes hidden by LEGACY_NON_SAFETY_FEATURES. The proxy
// sends those URLs here so the app's not-found page is the response.
export default function LegacyHiddenPage() {
  notFound();
}
