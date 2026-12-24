export const PACIFIC_TIMEZONE = "America/Los_Angeles";

export const CONFIGURED_PACKS = [
  { code: "CA", nameEn: "California", nameEs: "California", status: "CONFIGURED" as const },
] as const;

/** State names for pack selection. Only California has a verified pack. */
export const STATE_PACK_CHOICES = [
  { code: "", nameEn: "Not chosen", nameEs: "Sin elegir" },
  { code: "CA", nameEn: "California", nameEs: "California" },
  { code: "NV", nameEn: "Nevada", nameEs: "Nevada" },
  { code: "AZ", nameEn: "Arizona", nameEs: "Arizona" },
  { code: "OR", nameEn: "Oregon", nameEs: "Oregón" },
  { code: "WA", nameEn: "Washington", nameEs: "Washington" },
  { code: "TX", nameEn: "Texas", nameEs: "Texas" },
] as const;

export function packStatus(code: string | null | undefined) {
  if (!code) return "NOT_CONFIGURED" as const;
  return CONFIGURED_PACKS.some((pack) => pack.code === code) ? ("CONFIGURED" as const) : ("NOT_CONFIGURED" as const);
}

export function isConfiguredPack(code: string | null | undefined) {
  return packStatus(code) === "CONFIGURED";
}

export function projectTimezone(timezone: string | null | undefined) {
  const value = timezone?.trim();
  return value || PACIFIC_TIMEZONE;
}
