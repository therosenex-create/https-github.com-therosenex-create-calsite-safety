import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AI_RECOMMENDATION } from "../src/lib/ai/recommend";
import { prisma } from "../src/lib/db";
import { acceptDraft, createDraft, rejectDraft } from "../src/lib/services/drafts";
import { addFinding, createInspection, createProject, listIncidents } from "../src/lib/services/work";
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
    });
    await rejectDraft(admin, rejected.id);
    expect(await prisma.incidentReport.count({ where: { description: { contains: "UNIQUE-REJECT" } } })).toBe(0);
    expect((await prisma.aiDraft.findUniqueOrThrow({ where: { id: rejected.id } })).status).toBe("REJECTED");

    await expect(createDraft(worker, { kind: "TOOLBOX_TALK", title: "Ladders", notes: "Set the feet", projectId: project.id })).rejects.toMatchObject({ code: "forbidden" });
    await expect(acceptDraft(other, pending.id)).rejects.toMatchObject({ code: "not_found" });

    const accepted = await acceptDraft(worker, pending.id);
    const incident = await prisma.incidentReport.findUniqueOrThrow({ where: { id: accepted.recordId } });
    expect(incident.organizationId).toBe(admin.organizationId);
    expect(incident.description).toContain("UNIQUE-DRAFT");
    expect(incident.description).toContain("needs human review");
    expect(incident.peopleInvolved).toBeNull();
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
    });
    const action = await acceptDraft(admin, actionDraft.id);
    expect((await prisma.correctiveAction.findUniqueOrThrow({ where: { id: action.recordId } })).findingId).toBe(finding.id);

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