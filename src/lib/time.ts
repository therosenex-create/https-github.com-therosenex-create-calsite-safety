/** Interpret a datetime-local value as America/Los_Angeles and return UTC. */
export function pacificLocalToUtc(local: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) {
    throw new Error("invalid_pacific_local");
  }
  const [datePart, timePart] = local.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utc = desired;
  for (let pass = 0; pass < 3; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(utc));
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
    const observedHour = read("hour") === 24 ? 0 : read("hour");
    const observed = Date.UTC(read("year"), read("month") - 1, read("day"), observedHour, read("minute"), read("second"));
    utc += desired - observed;
  }
  return new Date(utc);
}

export function utcToPacificInput(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

export function parseDateOnly(value: string | null | undefined): Date | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("invalid_date");
  }
  return new Date(`${value}T00:00:00.000Z`);
}

export function toDateInput(value: Date | null | undefined): string {
  if (!value) return "";
  return value.toISOString().slice(0, 10);
}

export function formatDateOnly(locale: "en" | "es", value: Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
    timeZone: "UTC",
    dateStyle: "medium",
  }).format(value);
}

export function pacificTodayInput(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatPacific(locale: "en" | "es", value: Date | null | undefined): string {
  return formatInZone(locale, value, "America/Los_Angeles");
}

export function formatInZone(locale: "en" | "es", value: Date | null | undefined, timeZone?: string | null): string {
  if (!value) return "—";
  const zone = timeZone?.trim() || "America/Los_Angeles";
  try {
    return new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
      timeZone: zone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(value);
  } catch {
    return new Intl.DateTimeFormat(locale === "es" ? "es-US" : "en-US", {
      timeZone: "America/Los_Angeles",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(value);
  }
}

/** Interpret YYYY-MM-DDTHH:MM as a wall time in the given IANA zone and return UTC. */
export function zonedLocalToUtc(local: string, timeZone: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error("invalid_zoned_local");
  const [datePart, timePart] = local.split("T");
  const [year, month, day] = datePart.split("-").map(Number);
  const [hour, minute] = timePart.split(":").map(Number);
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utc = desired;
  for (let pass = 0; pass < 3; pass += 1) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(utc));
    const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
    const observedHour = read("hour") === 24 ? 0 : read("hour");
    const observed = Date.UTC(read("year"), read("month") - 1, read("day"), observedHour, read("minute"), read("second"));
    utc += desired - observed;
  }
  return new Date(utc);
}

function nextDate(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
}

/** Inclusive local dates in the project zone, as a UTC half-open range. */
export function localDateRangeUtc(from: string, to: string, timeZone: string) {
  return {
    start: zonedLocalToUtc(`${from}T00:00`, timeZone),
    end: zonedLocalToUtc(`${nextDate(to)}T00:00`, timeZone),
  };
}

/** Calendar date YYYY-MM-DD of an instant in the given IANA zone. */
export function localDateInZone(value: Date, timeZone?: string | null): string {
  const zone = timeZone?.trim() || "America/Los_Angeles";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(value);
  } catch {
    return localDateInZone(value, "America/Los_Angeles");
  }
}

/** Calendar year of an instant in America/Los_Angeles. */
export function pacificYear(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" }).format(date));
}

/** Current time in ms. Server components read the clock once per request through this. */
export function requestNow(): number {
  return Date.now();
}
