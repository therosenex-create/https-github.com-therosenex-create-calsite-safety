import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { readFileSync } from "node:fs";
import { checkInRequiresConnection, keepLatestChecklists, shouldKeepDraft, syncStatus, visibleToCompany, type FieldQueueItem } from "../src/lib/offline-queue";
import { t } from "../src/lib/i18n";
import { syncFieldBatch } from "../src/lib/services/field-sync";
import { createEmployee, createInspection, createMeeting, createProject, getInspection } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

const sampleId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

describe("field sync queue", () => {
  it("shows only the signed-in company's drafts", () => {
    const items: FieldQueueItem[] = [
      { id: sampleId, organizationId: "alpha", userId: "ada", kind: "incident", payload: { description: "ALPHA-SECRET" } },
      { id: otherId, organizationId: "beta", userId: "bea", kind: "incident", payload: { description: "BETA-SECRET" } },
    ];
    const visible = visibleToCompany(items, "alpha", "ada");
    expect(visible).toHaveLength(1);
    expect(JSON.stringify(visible)).not.toContain("BETA-SECRET");
  });

  it("keeps the later checklist when two saves of the same inspection are waiting", () => {
    const older: FieldQueueItem = {
      id: sampleId,
      organizationId: "alpha",
      userId: "ada",
      kind: "checklist",
      savedAt: 1,
      payload: { inspectionId: "insp", answers: [{ key: "debris", result: "NO" }] },
    };
    const newer: FieldQueueItem = {
      id: otherId,
      organizationId: "alpha",
      userId: "ada",
      kind: "checklist",
      savedAt: 2,
      payload: { inspectionId: "insp", answers: [{ key: "debris", result: "YES" }] },
    };
    const { keep, drop } = keepLatestChecklists([newer, older]);
    expect(drop).toEqual([sampleId]);
    expect(keep.map((item) => item.id)).toEqual([otherId]);
  });

  it("reports waiting, syncing, synced, and failed without claiming pages work offline", () => {
    expect(syncStatus({ count: 2, online: false, syncing: false, failed: false, synced: false })).toBe("waiting");
    expect(syncStatus({ count: 2, online: true, syncing: true, failed: false, synced: false })).toBe("syncing");
    expect(syncStatus({ count: 0, online: true, syncing: false, failed: false, synced: true })).toBe("synced");
    expect(syncStatus({ count: 1, online: true, syncing: false, failed: true, synced: false })).toBe("failed");
    expect(checkInRequiresConnection()).toBe(true);
    expect(t("en", "offline.checkInOnline")).toMatch(/connection/i);
    expect(t("es", "offline.checkInOnline")).toMatch(/conexión/i);
    expect(t("en", "photo.needsConnection")).toMatch(/connection/i);
    expect(t("es", "photo.camera")).toMatch(/foto/i);
    expect(t("es", "photo.library")).toMatch(/biblioteca/i);
    const page = readFileSync("src/app/app/inspections/[id]/page.tsx", "utf8");
    const control = readFileSync("src/components/inspection-photo.tsx", "utf8");
    expect(page).toContain('t(locale, "hints.photo")');
    expect(page).not.toContain("offline.photos");
    expect(control).toContain('capture="environment"');
    expect(control).toContain("sr-only");
    expect(control).not.toContain("getUserMedia");
  });

  it("keeps a draft the server may accept later", () => {
    expect(shouldKeepDraft("subscription_inactive")).toBe(true);
    expect(shouldKeepDraft("generic")).toBe(true);
    expect(shouldKeepDraft(undefined)).toBe(true);
    expect(shouldKeepDraft("invalid")).toBe(false);
    expect(shouldKeepDraft("too_big")).toBe(false);
    expect(shouldKeepDraft("too_small")).toBe(false);
    expect(shouldKeepDraft("not_found")).toBe(false);
  });

  it("applies a checklist, an incident, and attendance once, and hides them from another company", async () => {
    const checklistId = randomUUID();
    const incidentId = randomUUID();
    const attendanceId = randomUUID();
    const alpha = await createCompany("Alpha Queue");
    const beta = await createCompany("Beta Queue");
    const email = `queue-${Date.now()}@example.com`;
    const worker = await addWorker(alpha, email);
    await createEmployee(alpha, {
      firstName: "Wes",
      lastName: "Worker",
      email,
      phone: "",
      jobTitle: "Crew",
      trade: "Labor",
      preferredLanguage: "en",
      hireDate: "",
      status: "ACTIVE",
    });
    const project = await createProject(alpha, projectInput({ name: "QUEUE-JOB" }));
    const inspection = await createInspection(alpha, {
      projectId: project.id,
      category: "housekeeping",
      inspectedAt: "2026-12-12T09:30",
      inspectorName: "Chris Ortega",
      location: "Lobby",
      summary: "Walkway check",
      status: "OPEN",
    });
    const meeting = await createMeeting(alpha, {
      projectId: project.id,
      title: "Morning talk",
      topic: "Heat",
      language: "en",
      scheduledAt: "2026-12-12T07:00",
      leaderName: "Ada Admin",
      policyBasis: "COMPANY_POLICY",
      requirementCode: "",
      discussionPoints: "",
      workerQuestions: "",
      followUp: "",
      notes: "",
      status: "SCHEDULED",
    });

    const batch = {
      items: [
        {
          id: checklistId,
          kind: "checklist",
          payload: { inspectionId: inspection.id, answers: [{ key: "debris", result: "YES", note: "Swept" }] },
        },
        {
          id: incidentId,
          kind: "incident",
          payload: {
            projectId: project.id,
            type: "NEAR_MISS",
            severity: "LOW",
            occurredAt: "2026-12-12T08:15",
            location: "Pad",
            description: "A board slipped and nobody was hurt.",
            immediateActions: "",
            peopleInvolved: "",
            status: "CLOSED",
          },
        },
        {
          id: attendanceId,
          kind: "attendance",
          payload: { meetingId: meeting.id, acknowledgedAt: "2000-01-01T00:00" },
        },
      ],
    };

    const first = await syncFieldBatch(worker, batch);
    expect(first.every((row) => row.ok && row.replayed === false)).toBe(true);
    const second = await syncFieldBatch(worker, batch);
    expect(second.every((row) => row.ok && row.replayed === true)).toBe(true);

    const saved = await getInspection(alpha, inspection.id);
    const answers = saved.checklist as { key: string; result: string }[];
    expect(answers.find((answer) => answer.key === "debris")?.result).toBe("YES");
    expect(await prisma.incidentReport.count({ where: { organizationId: alpha.organizationId, description: "A board slipped and nobody was hurt." } })).toBe(1);
    const incident = await prisma.incidentReport.findFirstOrThrow({ where: { organizationId: alpha.organizationId, description: "A board slipped and nobody was hurt." } });
    expect(incident.status).toBe("OPEN");
    const attendance = await prisma.meetingAttendance.findFirstOrThrow({ where: { meetingId: meeting.id } });
    expect(attendance.acknowledgedAt).not.toBeNull();
    expect(attendance.acknowledgedAt?.getUTCFullYear()).toBeGreaterThan(2020);

    const foreign = await syncFieldBatch(beta, { items: [batch.items[0]] });
    expect(foreign[0]).toMatchObject({ ok: false, error: "not_found" });
    expect(await prisma.fieldSyncReceipt.count({ where: { id: checklistId } })).toBe(1);
    expect(await prisma.incidentReport.count({ where: { organizationId: beta.organizationId } })).toBe(0);
  });
});
