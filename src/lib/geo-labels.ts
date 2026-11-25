import { t, type Locale } from "./i18n";

export function geoLabels(locale: Locale) {
  return {
    capture: t(locale, "geo.capture"),
    clear: t(locale, "geo.clear"),
    saved: t(locale, "geo.saved"),
    accuracy: t(locale, "geo.accuracy"),
    locating: t(locale, "geo.locating"),
    denied: t(locale, "geo.denied"),
    unavailable: t(locale, "geo.unavailable"),
    hint: t(locale, "geo.hint"),
  };
}

/** Plain text for detail and print views. Returns null when no point was saved. */
export function geoText(
  locale: Locale,
  record: { latitude: { toString(): string } | null; longitude: { toString(): string } | null; locationAccuracyM: number | null },
) {
  if (record.latitude === null || record.longitude === null) return null;
  const accuracy = record.locationAccuracyM == null ? "" : ` · ${t(locale, "geo.accuracy")} ${record.locationAccuracyM} m`;
  return `${t(locale, "geo.saved")} ${record.latitude.toString()}, ${record.longitude.toString()}${accuracy}`;
}
