import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_RECOMMENDATION } from "../src/lib/ai/recommend";
import { prisma } from "../src/lib/db";
import { acceptDraft, createDraft, rejectDraft } from "../src/lib/services/drafts";
import { addFinding, createInspection, createProject, listIncidents } from "../src/lib/services/work";
import { pacificLocalToUtc } from "../src/lib/time";
import { addWorker, createCompany, projectInput } from "./helpers";

describe("recommendations", () => {
  it("stays off the incident list until a person accepts it", async () => {
    const source = readFileSync("src/lib/ai/recommend.ts", "utf8");
    expect(source).not.toMatch(/fetch\s*\(|anthropic|openai|generativelanguage/i);
    expect(AI_RECOMMENDATION).toMatch(/needs human review/i);
    expect(AI_RECOMMENDATION).toMatch(/qualified safety professional/i);

    const admin = await createCompany("Draft Builders");
    const other = await createCompany("Draft Other");
    const worker = await addWorker(admin);
    const project = await createProject(admin, projectInput({ name: "Draft Job" }));
    const programBefore = await prisma.iippProgram.findUnique({ where: { organizationId: admin.organizationId } });

    await expect(
      createDraft(admin, { kind: "INCIDENT", title: "Slip", notes: "Boards moved", peopleInvolved: "Ada" }),
    ).rejects.toBeTruthy();

    const pending = await createDraft(worker, {
      kind: "INCIDENT",
      title: "Trench boards",
      notes: "Trench boards slipped UNIQUE-DRAFT",
      projectId: project.id,
      location: "North trench",
      incidentType: "PROPERTY_DAMAGE",
      severity: "MEDIUM",
      occurredAt: "2026-12-12T09:30",
    });
    expect(pending.status).toBe("PENDING_REVIEW");
    expect(pending.body).toContain(AI_RECOMMENDATION);
    expect(JSON.stringify(pending.source)).not.toMatch(/medical|diagnosis|peopleInvolved/i);
    expect((await listIncidents(admin)).items.map((item) => item.id)).not.toContain(pending.id);
    expect(await prisma.incidentReport.count({ where: { organizationId: admin.organizationId, description: { contains: "UNIQUE-DRAFT" } } })).toBe(0);

    const rejected = await createDraft(admin, {
      kind: "INCIDENT",
      title: "Reject me",
      notes: "This stays a recommendation UNIQUE-REJECT",
      incidentType: "OTHER",
      severity: "LOW",
      occurredAt: "2026-12-12T09:30",
    });
    await rejectDraft(admin, rejected.id);
    expect(await prisma.incidentReport.count({ where: { description: { contains: "UNIQUE-REJECT" } } })).toBe(0);
    expect((await prisma.aiDraft.findUniqueOrThrow({ where: { id: rejected.id } })).status).toBe("REJECTED");

    await expect(createDraft(worker, { kind: "TOOLBOX_TALK", title: "Ladders", notes: "Set the feet", projectId: project.id })).rejects.toMatchObject({ code: "forbidden" });
    await expect(acceptDraft(other, pending.id)).rejects.toMatchObject({ code: "not_found" });

    const accepted = await acceptDraft(worker, pending.id);
    const incident = await prisma.incidentReport.findUniqueOrThrow({ where: { id: accepted.recordId } });
    expect(incident.organizationId).toBe(admin.organizationId);
    expect(incident.type).toBe("PROPERTY_DAMAGE");
    expect(incident.severity).toBe("MEDIUM");
    expect(incident.occurredAt.toISOString()).toBe(pacificLocalToUtc("2026-12-12T09:30").toISOString());
    expect(incident.description).toContain("Trench boards");
    expect(incident.description).toContain("UNIQUE-DRAFT");
    expect(incident.description).toContain("needs human review");
    expect(incident.peopleInvolved).toBeNull();
    const others = await createDraft(admin, {
      kind: "INCIDENT",
      title: "Not the worker",
      notes: "Another person's recommendation",
      incidentType: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-12-12T10:00",
    });
    await expect(acceptDraft(worker, others.id)).rejects.toMatchObject({ code: "not_found" });
    expect((await listIncidents(admin)).items.map((item) => item.id)).toContain(incident.id);

    const inspection = await createInspection(admin, {
      projectId: project.id,
      category: "housekeeping",
      inspectedAt: "2026-12-12T09:30",
      inspectorName: "Ada Admin",
      location: "Yard",
      summary: "Open finding",
      status: "OPEN",
    });
    const finding = await addFinding(admin, inspection.id, { description: "Loose boards", severity: "MEDIUM", immediateAction: "" });
    const actionDraft = await createDraft(admin, {
      kind: "CORRECTIVE_ACTION",
      title: "Reset the boards",
      notes: "Stack them flat",
      findingId: finding.id,
      responsibleName: "Luz Martinez",
      dueDate: "2026-12-20",
    });
    const action = await acceptDraft(admin, actionDraft.id);
    const corrective = await prisma.correctiveAction.findUniqueOrThrow({ where: { id: action.recordId } });
    expect(corrective.findingId).toBe(finding.id);
    expect(corrective.responsibleName).toBe("Luz Martinez");
    expect(corrective.dueDate?.toISOString().slice(0, 10)).toBe("2026-12-20");

    const talk = await createDraft(admin, {
      kind: "TOOLBOX_TALK",
      title: "Ladder feet",
      notes: "Set the feet on solid ground",
      projectId: project.id,
      scheduledAt: "2026-12-12T07:00",
      leaderName: "Elena Rostova",
    });
    const meetingId = (await acceptDraft(admin, talk.id)).recordId;
    const meeting = await prisma.safetyMeeting.findUniqueOrThrow({ where: { id: meetingId } });
    expect(meeting.meetingKind).toBe("TAILGATE");
    expect(meeting.leaderName).toBe("Elena Rostova");
    expect(meeting.scheduledAt.toISOString()).toBe(pacificLocalToUtc("2026-12-12T07:00").toISOString());

    await expect(createDraft(admin, {
      kind: "TOOLBOX_TALK",
      title: "Long name",
      notes: "Set the feet",
      projectId: project.id,
      scheduledAt: "2026-12-12T07:00",
      leaderName: "x".repeat(121),
    })).rejects.toMatchObject({ code: "too_big" });
    await expect(createDraft(admin, {
      kind: "INCIDENT",
      title: "Too long",
      notes: "x".repeat(3201),
      incidentType: "OTHER",
      severity: "LOW",
      occurredAt: "2026-12-12T09:30",
    })).rejects.toMatchObject({ code: "too_big" });

    const suggestion = await createDraft(admin, {
      kind: "IIPP_SUGGESTION",
      title: "Morning walk",
      notes: "Walk the site before work starts",
    });
    await acceptDraft(admin, suggestion.id);
    const programAfter = await prisma.iippProgram.findUnique({ where: { organizationId: admin.organizationId } });
    expect(programAfter?.implementationClaim).toBe(programBefore?.implementationClaim ?? null);
    expect(await prisma.safetyDocument.count({ where: { organizationId: admin.organizationId, title: "Morning walk" } })).toBe(1);
  });
});