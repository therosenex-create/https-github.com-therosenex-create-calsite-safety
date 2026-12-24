export const PACIFIC_TIMEZONE = "America/Los_Angeles";

export const CONFIGURED_PACKS = [
  { code: "CA", nameEn: "California", nameEs: "California", status: "CONFIGURED" as const },
] as const;

/** State names for pack selection. Only California has a verified pack. */
export const STATE_PACK_CHOICES = [
  { code: "", nameEn: "Not chosen", nameEs: "Sin elegir" },
  { code: "AL", nameEn: "Alabama", nameEs: "Alabama" },
  { code: "AK", nameEn: "Alaska", nameEs: "Alaska" },
  { code: "AZ", nameEn: "Arizona", nameEs: "Arizona" },
  { code: "AR", nameEn: "Arkansas", nameEs: "Arkansas" },
  { code: "CA", nameEn: "California", nameEs: "California" },
  { code: "CO", nameEn: "Colorado", nameEs: "Colorado" },
  { code: "CT", nameEn: "Connecticut", nameEs: "Connecticut" },
  { code: "DE", nameEn: "Delaware", nameEs: "Delaware" },
  { code: "DC", nameEn: "District of Columbia", nameEs: "Distrito de Columbia" },
  { code: "FL", nameEn: "Florida", nameEs: "Florida" },
  { code: "GA", nameEn: "Georgia", nameEs: "Georgia" },
  { code: "HI", nameEn: "Hawaii", nameEs: "Hawái" },
  { code: "ID", nameEn: "Idaho", nameEs: "Idaho" },
  { code: "IL", nameEn: "Illinois", nameEs: "Illinois" },
  { code: "IN", nameEn: "Indiana", nameEs: "Indiana" },
  { code: "IA", nameEn: "Iowa", nameEs: "Iowa" },
  { code: "KS", nameEn: "Kansas", nameEs: "Kansas" },
  { code: "KY", nameEn: "Kentucky", nameEs: "Kentucky" },
  { code: "LA", nameEn: "Louisiana", nameEs: "Luisiana" },
  { code: "ME", nameEn: "Maine", nameEs: "Maine" },
  { code: "MD", nameEn: "Maryland", nameEs: "Maryland" },
  { code: "MA", nameEn: "Massachusetts", nameEs: "Massachusetts" },
  { code: "MI", nameEn: "Michigan", nameEs: "Míchigan" },
  { code: "MN", nameEn: "Minnesota", nameEs: "Minnesota" },
  { code: "MS", nameEn: "Mississippi", nameEs: "Misisipi" },
  { code: "MO", nameEn: "Missouri", nameEs: "Misuri" },
  { code: "MT", nameEn: "Montana", nameEs: "Montana" },
  { code: "NE", nameEn: "Nebraska", nameEs: "Nebraska" },
  { code: "NV", nameEn: "Nevada", nameEs: "Nevada" },
  { code: "NH", nameEn: "New Hampshire", nameEs: "Nuevo Hampshire" },
  { code: "NJ", nameEn: "New Jersey", nameEs: "Nueva Jersey" },
  { code: "NM", nameEn: "New Mexico", nameEs: "Nuevo México" },
  { code: "NY", nameEn: "New York", nameEs: "Nueva York" },
  { code: "NC", nameEn: "North Carolina", nameEs: "Carolina del Norte" },
  { code: "ND", nameEn: "North Dakota", nameEs: "Dakota del Norte" },
  { code: "OH", nameEn: "Ohio", nameEs: "Ohio" },
  { code: "OK", nameEn: "Oklahoma", nameEs: "Oklahoma" },
  { code: "OR", nameEn: "Oregon", nameEs: "Oregón" },
  { code: "PA", nameEn: "Pennsylvania", nameEs: "Pensilvania" },
  { code: "RI", nameEn: "Rhode Island", nameEs: "Rhode Island" },
  { code: "SC", nameEn: "South Carolina", nameEs: "Carolina del Sur" },
  { code: "SD", nameEn: "South Dakota", nameEs: "Dakota del Sur" },
  { code: "TN", nameEn: "Tennessee", nameEs: "Tennessee" },
  { code: "TX", nameEn: "Texas", nameEs: "Texas" },
  { code: "UT", nameEn: "Utah", nameEs: "Utah" },
  { code: "VT", nameEn: "Vermont", nameEs: "Vermont" },
  { code: "VA", nameEn: "Virginia", nameEs: "Virginia" },
  { code: "WA", nameEn: "Washington", nameEs: "Washington" },
  { code: "WV", nameEn: "West Virginia", nameEs: "Virginia Occidental" },
  { code: "WI", nameEn: "Wisconsin", nameEs: "Wisconsin" },
  { code: "WY", nameEn: "Wyoming", nameEs: "Wyoming" },
] as const;

export const US_TIMEZONES = [
  { id: "America/New_York", nameEn: "Eastern — America/New_York", nameEs: "Este — America/New_York" },
  { id: "America/Chicago", nameEn: "Central — America/Chicago", nameEs: "Centro — America/Chicago" },
  { id: "America/Denver", nameEn: "Mountain — America/Denver", nameEs: "Montaña — America/Denver" },
  { id: "America/Phoenix", nameEn: "Arizona — America/Phoenix", nameEs: "Arizona — America/Phoenix" },
  { id: "America/Los_Angeles", nameEn: "Pacific — America/Los_Angeles", nameEs: "Pacífico — America/Los_Angeles" },
  { id: "America/Anchorage", nameEn: "Alaska — America/Anchorage", nameEs: "Alaska — America/Anchorage" },
  { id: "Pacific/Honolulu", nameEn: "Hawaii — Pacific/Honolulu", nameEs: "Hawái — Pacific/Honolulu" },
] as const;

const STATE_CODES = new Set<string>(STATE_PACK_CHOICES.map((item) => item.code).filter(Boolean));

export function packStatus(code: string | null | undefined) {
  if (!code) return "NOT_CONFIGURED" as const;
  return CONFIGURED_PACKS.some((pack) => pack.code === code) ? ("CONFIGURED" as const) : ("NOT_CONFIGURED" as const);
}

export function isConfiguredPack(code: string | null | undefined) {
  return packStatus(code) === "CONFIGURED";
}

export function isKnownPackChoice(code: string | null | undefined) {
  if (!code) return true;
  return STATE_CODES.has(code);
}

export function isIanaTimeZone(value: string) {
  if (!/^[A-Za-z0-9_+\-/]+$/.test(value) || !value.includes("/")) return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: value });
    return Intl.supportedValuesOf("timeZone").includes(value);
  } catch {
    return false;
  }
}

export function projectTimezone(timezone: string | null | undefined) {
  const value = timezone?.trim();
  return value || PACIFIC_TIMEZONE;
}
