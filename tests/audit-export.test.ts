import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { exportAuditCsv } from "../src/lib/services/regulatory";
import { createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

describe("audit export", () => {
  it("downloads the company list and still refuses changes to past events", async () => {
    const admin = await createCompany("Audit Export Co");
    const other = await createCompany("Audit Other Co");
    const worker = await addWorker(admin);
    const project = await createProject(admin, projectInput({ name: "AUDIT-EXPORT-JOB" }));

    const starter = {
      ...admin,
      access: { ...admin.access, features: new Set([...admin.access.features].filter((feature) => feature !== "audit_export")) },
    };
    await expect(exportAuditCsv(starter)).rejects.toMatchObject({ code: "plan_upgrade_required" });

    await prisma.user.update({ where: { id: admin.userId }, data: { name: "=1+1" } });
    const csv = await exportAuditCsv(admin);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv.split("\n").some((line) => line.startsWith("="))).toBe(false);
    expect(csv.split("\n")[0]).toBe("created_at,action,entity_type,entity_id,actor_name,actor_email,actor_role");
    expect(csv).toContain("create_project");
    expect(csv).toContain(project.id);
    expect(await exportAuditCsv(other)).not.toContain(project.id);
    await expect(exportAuditCsv(worker)).rejects.toMatchObject({ code: "forbidden" });

    const event = await prisma.auditEvent.findFirstOrThrow({
      where: { organizationId: admin.organizationId, entityId: project.id, action: "create_project" },
    });
    await expect(prisma.auditEvent.update({ where: { id: event.id }, data: { action: "tampered" } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditEvent.delete({ where: { id: event.id } })).rejects.toThrow(/append-only/);
    const kept = await prisma.auditEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(kept.action).toBe("create_project");
  });
});