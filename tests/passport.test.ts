import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { sha256 } from "../src/lib/fingerprint";
import { rotateKiosk } from "../src/lib/services/crew-sign";
import { issuePassport, openPassport, revokePassport, savePassportItems } from "../src/lib/services/passport";
import { formatPacific } from "../src/lib/time";
import { createInspection, createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

describe("project safety passport", () => {
  it("shows only the records marked on that project, and a revoked or kiosk token does not open it", async () => {
    const admin = await createCompany("Passport Builders");
    const other = await createCompany("Other Crew");
    const worker = await addWorker(admin);
    const projectA = await createProject(admin, projectInput({ name: "Project Alpha", code: "PAL" }));
    const projectB = await createProject(admin, projectInput({ name: "Project Beta", code: "PBE" }));
    const meetingA = await prisma.safetyMeeting.create({
      data: {
        organizationId: admin.organizationId,
        projectId: projectA.id,
        createdById: admin.userId,
        title: "Trenching",
        topic: "Trenching",
        scheduledAt: new Date("2026-12-02T04:00:00.000Z"),
        leaderName: "Ada Admin",
        discussionPoints: "secret discussion alpha",
      },
    });
    const meetingB = await prisma.safetyMeeting.create({
      data: {
        organizationId: admin.organizationId,
        projectId: projectB.id,
        createdById: admin.userId,
        title: "Other job",
        topic: "Other job",
        scheduledAt: new Date("2026-12-02T16:00:00.000Z"),
        leaderName: "Ada Admin",
        discussionPoints: "secret discussion beta",
      },
    });
    const inspection = await createInspection(admin, {
      projectId: projectA.id,
      category: "housekeeping",
      inspectedAt: "2026-12-12T09:30",
      inspectorName: "Chris Ortega",
      location: "Lobby",
      summary: "Walkway narrative secret",
      status: "OPEN",
    });
    await prisma.finding.create({
      data: {
        organizationId: admin.organizationId,
        inspectionId: inspection.id,
        description: "Exposed rebar narrative",
      },
    });
    const document = await prisma.safetyDocument.create({
      data: {
        organizationId: admin.organizationId,
        projectId: projectA.id,
        createdById: admin.userId,
        title: "IIPP binder",
        category: "program",
        contentBytes: Buffer.from("secret-file-bytes"),
      },
    });

    await expect(issuePassport(worker, projectA.id, [])).rejects.toMatchObject({ code: "forbidden" });
    await expect(issuePassport(other, projectA.id, [])).rejects.toMatchObject({ code: "not_found" });
    await expect(
      issuePassport(admin, projectA.id, [{ kind: "MEETING", recordId: meetingB.id }]),
    ).rejects.toMatchObject({ code: "not_found" });

    const issued = await issuePassport(admin, projectA.id, [
      { kind: "MEETING", recordId: meetingA.id },
      { kind: "INSPECTION", recordId: inspection.id },
      { kind: "DOCUMENT", recordId: document.id },
    ]);
    const stored = await prisma.projectPassport.findFirstOrThrow({
      where: { projectId: projectA.id, revokedAt: null },
    });
    expect(stored.tokenHash).toBe(sha256(issued.token));
    expect(JSON.stringify(stored)).not.toContain(issued.token);

    const view = await openPassport(issued.token);
    const rendered = JSON.stringify(view);
    expect(view.project.name).toBe("Project Alpha");
    expect(view.project.code).toBe("PAL");
    expect(view.items.map((item) => item.label).sort()).toEqual(["IIPP binder", "Trenching", "housekeeping"].sort());
    expect(view.items.find((item) => item.kind === "INSPECTION")?.openFindings).toBe(1);
    expect(formatPacific("en", view.items.find((item) => item.kind === "MEETING")?.at)).toContain("Dec 1, 2026");

    await savePassportItems(
      admin,
      projectA.id,
      [{ kind: "MEETING", recordId: meetingA.id }],
      [
        { kind: "MEETING", recordId: meetingA.id },
        { kind: "INSPECTION", recordId: inspection.id },
      ],
    );
    const saved = await openPassport(issued.token);
    expect(saved.items.map((item) => item.label).sort()).toEqual(["IIPP binder", "Trenching"].sort());
    await expect(issuePassport(admin, projectA.id, [])).rejects.toMatchObject({ code: "invalid" });
    expect((await openPassport(issued.token)).project.name).toBe("Project Alpha");
    expect(rendered).not.toContain("secret discussion");
    expect(rendered).not.toContain("Walkway narrative secret");
    expect(rendered).not.toContain("Exposed rebar narrative");
    expect(rendered).not.toContain("secret-file-bytes");
    expect(rendered).not.toContain("Project Beta");
    expect(rendered).not.toContain("Other job");

    const kiosk = await rotateKiosk(admin, projectA.id);
    await expect(openPassport(kiosk.token)).rejects.toMatchObject({ code: "not_found" });

    await revokePassport(admin, projectA.id);
    await expect(openPassport(issued.token)).rejects.toMatchObject({ code: "not_found" });
  });
});