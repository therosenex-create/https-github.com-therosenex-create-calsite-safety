export function reminderScheduleTarget(secret: string | undefined, siteUrl: string | undefined) {
  const cleanSecret = secret?.trim() ?? "";
  const cleanUrl = siteUrl?.trim() ?? "";
  if (!cleanSecret) return { skip: true as const, reason: "unconfigured" as const };
  if (!cleanUrl) return { skip: true as const, reason: "missing_url" as const };
  return {
    skip: false as const,
    url: `${cleanUrl.replace(/\/$/, "")}/api/jobs/reminders`,
    secret: cleanSecret,
  };
}
