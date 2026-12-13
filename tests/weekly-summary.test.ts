import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import type { Mailer, MailResult } from "../src/lib/mailer";
import { evaluateWeekly } from "../src/lib/services/reminders";
import { createIncident, createProject } from "../src/lib/services/work";
import { createCompany, projectInput } from "./helpers";

function mailer() {
  const sent: string[] = [];
  const stub: Mailer = {
    async sendInvitation(): Promise<MailResult> { return { delivered: false, provider: "test", reason: "unused" }; },
    async sendPasswordReset(): Promise<MailResult> { return { delivered: false, provider: "test", reason: "unused" }; },
    async sendDeletionNotice(): Promise<MailResult> { return { delivered: false, provider: "test", reason: "unused" }; },
    async sendNotice(message) {
      sent.push(message.to);
      return { delivered: true, provider: "test", reason: "ok" };
    },
  };
  return { stub, sent };
}

describe("weekly summary", () => {
  it("keeps one counts-only summary per company per week", async () => {
    const admin = await createCompany("Weekly Co");
    const other = await createCompany("Weekly Other");
    const project = await createProject(admin, projectInput({ name: "Weekly Job" }));
    await createIncident(admin, {
      projectId: project.id,
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-12-12T09:30",
      location: "Yard",
      description: "Secret narrative WEEKLY-INCIDENT",
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
    });
    const firstMail = mailer();
    const first = await evaluateWeekly(admin, new Date("2026-12-13T18:00:00.000Z"), firstMail.stub);
    const againMail = mailer();
    const again = await evaluateWeekly(admin, new Date("2026-12-13T22:00:00.000Z"), againMail.stub);
    const nextMail = mailer();
    const next = await evaluateWeekly(admin, new Date("2026-12-14T18:00:00.000Z"), nextMail.stub);

    expect(again.id).toBe(first.id);
    expect(next.id).not.toBe(first.id);
    expect(first.body).toContain("Open incidents: 1");
    expect(first.body).toContain("Counts only");
    expect(first.body).not.toContain("WEEKLY-INCIDENT");
    expect(firstMail.sent).toEqual([admin.email]);
    expect(againMail.sent).toEqual([]);
    expect(nextMail.sent).toEqual([admin.email]);
    const otherSummary = await evaluateWeekly(other, new Date("2026-12-13T18:00:00.000Z"), mailer().stub);
    expect(otherSummary.body).toContain("Open incidents: 0");
    expect(await prisma.notificationDelivery.count({ where: { organizationId: admin.organizationId, rule: "WEEKLY_SUMMARY", channel: "IN_APP" } })).toBe(2);
  });
});