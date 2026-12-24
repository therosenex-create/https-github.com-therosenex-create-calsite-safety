import { afterEach, describe, expect, it } from "vitest";
import { GET, POST } from "../src/app/api/jobs/reminders/route";
import { prisma } from "../src/lib/db";
import { runReminderJob } from "../src/lib/services/reminder-job";
import { createEmployee, createProject } from "../src/lib/services/work";
import { createCompany, projectInput } from "./helpers";

afterEach(() => {
  delete process.env.REMINDER_JOB_SECRET;
});

describe("reminder job entry point", () => {
  it("refuses an anonymous call and a missing secret", async () => {
    const closed = await POST(new Request("http://localhost/api/jobs/reminders", { method: "POST" }));
    expect(closed.status).toBe(503);
    process.env.REMINDER_JOB_SECRET = "job-secret-for-tests";
    const anonymous = await GET(new Request("http://localhost/api/jobs/reminders"));
    expect(anonymous.status).toBe(401);
    const wrong = await POST(
      new Request("http://localhost/api/jobs/reminders", {
        method: "POST",
        headers: { authorization: "Bearer wrong-secret" },
      }),
    );
    expect(wrong.status).toBe(401);
  });

  it("evaluates each company through the tenant path and stays safe to run twice", async () => {
    process.env.REMINDER_JOB_SECRET = "job-secret-for-tests";
    const admin = await createCompany("Job Reminder Co");
    const other = await createCompany("Job Reminder Other");
    const project = await createProject(admin, projectInput({ name: "Job Reminder Project" }));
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
    await prisma.trainingRecord.create({
      data: {
        organizationId: admin.organizationId,
        employeeId: employee.id,
        projectId: project.id,
        createdById: admin.userId,
        topic: "Job reminder training",
        completedOn: new Date("2026-01-01T00:00:00.000Z"),
        expiresOn: new Date("2027-01-10T00:00:00.000Z"),
      },
    });
    await prisma.trainingRecord.create({
      data: {
        organizationId: other.organizationId,
        employeeId: (
          await createEmployee(other, {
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
          })
        ).id,
        createdById: other.userId,
        topic: "Other job reminder training",
        completedOn: new Date("2026-01-01T00:00:00.000Z"),
        expiresOn: new Date("2027-01-10T00:00:00.000Z"),
      },
    });

    const first = await POST(
      new Request("http://localhost/api/jobs/reminders", {
        method: "POST",
        headers: { authorization: "Bearer job-secret-for-tests" },
      }),
    );
    expect(first.status).toBe(200);
    const firstBody = (await first.json()) as { ok: boolean; organizations: number };
    expect(firstBody.ok).toBe(true);
    expect(firstBody.organizations).toBeGreaterThanOrEqual(2);

    const adminCount = await prisma.notificationDelivery.count({
      where: { organizationId: admin.organizationId, rule: "TRAINING_EXPIRING" },
    });
    const otherCount = await prisma.notificationDelivery.count({
      where: { organizationId: other.organizationId, rule: "TRAINING_EXPIRING" },
    });
    expect(adminCount).toBeGreaterThan(0);
    expect(otherCount).toBeGreaterThan(0);

    await runReminderJob(new Date());
    expect(
      await prisma.notificationDelivery.count({
        where: { organizationId: admin.organizationId, rule: "TRAINING_EXPIRING" },
      }),
    ).toBe(adminCount);
  });
});
