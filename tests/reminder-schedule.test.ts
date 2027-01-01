import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { reminderScheduleTarget } from "../src/lib/reminder-schedule";

describe("reminder schedule target", () => {
  it("skips safely when the secret or site URL is missing", () => {
    expect(reminderScheduleTarget(undefined, "https://example.com")).toEqual({ skip: true, reason: "unconfigured" });
    expect(reminderScheduleTarget("  ", "https://example.com")).toEqual({ skip: true, reason: "unconfigured" });
    expect(reminderScheduleTarget("secret", undefined)).toEqual({ skip: true, reason: "missing_url" });
  });

  it("builds the reminder endpoint when both values are present", () => {
    expect(reminderScheduleTarget(" secret ", "https://example.com/")).toEqual({
      skip: false,
      url: "https://example.com/api/jobs/reminders",
      secret: "secret",
    });
  });
});

describe("Netlify form skeleton", () => {
  it("declares both public forms with matching field names and a honeypot", () => {
    const html = readFileSync("public/__forms.html", "utf8");
    expect(html).toContain('name="demo-request"');
    expect(html).toContain('name="business-inquiry"');
    expect(html).toContain('data-netlify="true"');
    expect(html).toContain('netlify-honeypot="bot-field"');
    for (const field of ["form-name", "subject", "locale", "bot-field", "name", "email", "company", "role", "phone", "crewSize", "topic", "message"]) {
      expect(html).toContain(`name="${field}"`);
    }
  });
});
