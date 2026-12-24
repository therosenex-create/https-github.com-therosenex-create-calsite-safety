import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { t } from "../src/lib/i18n";
import { createEmployee, createInspection, createMeeting, createProject, getWorkerToday } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

describe("worker Today and meeting copy", () => {
  it("lists an unacknowledged tailgate and an open inspection for the signed-in worker", async () => {
    const admin = await createCompany("Worker Today Co");
    const email = `worker-today-${Date.now()}@example.test`;
    const worker = await addWorker(admin, email);
    await createEmployee(admin, {
      firstName: "Wes",
      lastName: "Worker",
      email,
      phone: "",
      jobTitle: "Crew",
      trade: "Labor",
      preferredLanguage: "en",
      hireDate: "",
      status: "ACTIVE",
      workerType: "W2",
    });
    const project = await createProject(admin, projectInput({ name: "Worker Today Job" }));
    const meeting = await createMeeting(admin, {
      projectId: project.id,
      title: "Morning tailgate",
      topic: "Housekeeping",
      language: "en",
      scheduledAt: "2026-12-22T07:00",
      leaderName: "Ada Admin",
      policyBasis: "COMPANY_POLICY",
      requirementCode: "",
      discussionPoints: "Keep the walkway clear.",
      workerQuestions: "",
      followUp: "",
      notes: "",
      status: "SCHEDULED",
    });
    await prisma.safetyMeeting.update({ where: { id: meeting.id }, data: { meetingKind: "TAILGATE" } });
    const inspection = await createInspection(admin, {
      projectId: project.id,
      category: "housekeeping",
      inspectedAt: "2026-12-22T08:00",
      inspectorName: "Ada Admin",
      location: "Yard",
      summary: "Open inspection for the worker path.",
      status: "OPEN",
    });

    const today = await getWorkerToday(worker);
    expect(today.tailgates.map((row) => row.id)).toContain(meeting.id);
    expect(today.inspections.map((row) => row.id)).toContain(inspection.id);

    const other = await createCompany("Other Worker Co");
    const outsider = await addWorker(other, `outsider-${Date.now()}@example.test`);
    const hidden = await getWorkerToday(outsider);
    expect(hidden.tailgates.map((row) => row.id)).not.toContain(meeting.id);
    expect(hidden.inspections.map((row) => row.id)).not.toContain(inspection.id);
  });

  it("keeps the manager dashboard copy and translates leftover meeting strings", () => {
    const dashboard = readFileSync("src/app/app/page.tsx", "utf8");
    expect(dashboard).toMatch(/actor\.role === "WORKER"/);
    expect(dashboard).toMatch(/dash\.queue/);
    expect(t("es", "meetings.code")).toBe("Código");
    expect(t("es", "meetings.void")).toBe("anulada");
    expect(t("es", "meetings.flagged")).toBe("marcada");
    expect(t("es", "meetings.paperOriginal")).toMatch(/papel/);
    expect(t("es", "meetings.lang.en")).toBe("Inglés");
    expect(t("es", "worker.reportIncident")).toMatch(/incidente/i);
    expect(t("es", "worker.tailgates")).toBe("Charlas pendientes de acuse");
    expect(t("es", "worker.todayIntro")).toMatch(/pendiente de acuse/);
    expect(t("es", "worker.tailgates")).not.toMatch(/por acusar/);
    expect(t("es", "worker.todayIntro")).not.toMatch(/acusar recibo/);
    const meetingPage = readFileSync("src/app/app/meetings/[id]/page.tsx", "utf8");
    expect(meetingPage).not.toMatch(/Code:/);
    expect(meetingPage).not.toMatch(/Signed original on paper/);
    expect(meetingPage).not.toMatch(/>English</);
  });
});
