import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import type { Mailer, MailResult } from "../src/lib/mailer";
import { evaluateReminders } from "../src/lib/services/reminders";
import { addCorrectiveAction, addFinding, createEmployee, createInspection, createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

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

describe("reminders", () => {
  it("creates one delivery for a second pass in the same window and emails only this company", async () => {
    const admin = await createCompany("Reminder Co");
    const other = await createCompany("Reminder Other");
    const worker = await addWorker(admin);
    const project = await createProject(admin, projectInput({ name: "Reminder Job" }));
    const employee = await createEmployee(admin, {
      firstName: "Luz",
      lastName: "Martinez",
      email: "",
      phone: "",
      jobTitle: "Crew",
      trade: "Labor",
      preferredLanguage: "en",
      hireDate: "",
      status: "ACTIVE",
      workerType: "W2",
    });
    const training = await prisma.trainingRecord.create({
      data: {
        organizationId: admin.organizationId,
        employeeId: employee.id,
        createdById: admin.userId,
        topic: "Fall protection UNIQUE-TRAIN",
        completedOn: new Date("2026-01-01T00:00:00.000Z"),
        expiresOn: new Date("2026-12-20T00:00:00.000Z"),
      },
    });
    await prisma.trainingRecord.create({
      data: {
        organizationId: other.organizationId,
        employeeId: (await createEmployee(other, {
          firstName: "Other",
          lastName: "Crew",
          email: "",
          phone: "",
          jobTitle: "Crew",
          trade: "Labor",
          preferredLanguage: "en",
          hireDate: "",
          status: "ACTIVE",
          workerType: "W2",
        })).id,
        createdById: other.userId,
        topic: "Other company training",
        completedOn: new Date("2026-01-01T00:00:00.000Z"),
        expiresOn: new Date("2026-12-20T00:00:00.000Z"),
      },
    });
    await prisma.safetyDocument.create({
      data: {
        organizationId: admin.organizationId,
        createdById: admin.userId,
        title: "Expiring binder",
        category: "training",
        expiresOn: new Date("2026-12-18T00:00:00.000Z"),
      },
    });
    await prisma.safetyDocument.create({
      data: {
        organizationId: admin.organizationId,
        createdById: admin.userId,
        title: "Undated binder",
        category: "other",
      },
    });
    const inspection = await createInspection(admin, {
      projectId: project.id,
      category: "housekeeping",
      inspectedAt: "2026-12-01T09:30",
      inspectorName: "Ada Admin",
      location: "Yard",
      summary: "Boards",
      status: "OPEN",
    });
    const finding = await addFinding(admin, inspection.id, { description: "Loose boards", severity: "LOW", immediateAction: "" });
    await addCorrectiveAction(admin, finding.id, {
      description: "Reset the stack",
      responsibleName: "Ada Admin",
      dueDate: "2020-01-01",
      evidenceNote: "",
      status: "OPEN",
    });

    const firstMail = mailer();
    const first = await evaluateReminders(admin, new Date("2026-12-13T18:00:00.000Z"), firstMail.stub);
    const secondMail = mailer();
    const second = await evaluateReminders(admin, new Date("2026-12-13T20:00:00.000Z"), secondMail.stub);

    expect(first.map((row) => row.entityId).sort()).toEqual(second.map((row) => row.entityId).sort());
    expect(first.some((row) => row.body.includes("UNIQUE-TRAIN"))).toBe(true);
    expect(first.some((row) => row.body.includes("Expiring binder"))).toBe(true);
    expect(first.some((row) => row.body.includes("Undated binder"))).toBe(false);
    expect(first.some((row) => row.body.includes("Other company"))).toBe(false);
    expect(first.some((row) => row.title === "Corrective action is overdue")).toBe(true);
    expect(await prisma.notificationDelivery.count({ where: { organizationId: admin.organizationId, entityId: training.id } })).toBe(1);
    expect(firstMail.sent).toEqual([admin.email]);
    expect(secondMail.sent).toEqual([]);
    expect(firstMail.sent.every((email) => email === admin.email)).toBe(true);
    await expect(evaluateReminders(worker)).rejects.toMatchObject({ code: "forbidden" });
  });
});