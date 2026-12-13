import { describe, expect, it } from "vitest";
import { prisma, tenantPrisma, bindTenant } from "../src/lib/db";
import { createDocument, createIncident, createProject, getIncident, getProject, readDocumentFile } from "../src/lib/services/work";
import { createAgency, createCompany, projectInput } from "./helpers";

describe("database tenant isolation", () => {
  it("lets the app role read only the company set on the connection", async () => {
    const alpha = await createCompany("Alpha Concrete");
    const beta = await createCompany("Beta Fencing");
    const agency = await createAgency("City of Audit");
    const project = await createProject(alpha, projectInput({ name: "ALPHA-RLS-PROJECT" }));
    const incident = await createIncident(alpha, {
      projectId: project.id,
      type: "INJURY",
      severity: "MEDIUM",
      occurredAt: "2026-11-02T08:15",
      location: "Pad",
      description: "ALPHA-RLS-NARRATIVE",
      immediateActions: "First aid",
      peopleInvolved: "",
      investigationNotes: "ALPHA-RLS-NOTES",
      status: "OPEN",
    });
    const document = await createDocument(
      alpha,
      { projectId: project.id, title: "ALPHA-RLS-FILE", category: "other", description: "private" },
      { name: "alpha.txt", mimeType: "text/plain", bytes: Buffer.from("ALPHA-RLS-BYTES") },
    );

    bindTenant(beta);
    await expect(getProject(beta, project.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(getIncident(beta, incident.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(readDocumentFile(beta, document.id)).rejects.toMatchObject({ code: "not_found" });
    const betaProjects = await tenantPrisma.project.findMany();
    expect(betaProjects.some((row) => row.name === "ALPHA-RLS-PROJECT")).toBe(false);

    bindTenant(agency);
    await expect(getProject(agency, project.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(readDocumentFile(agency, document.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(getIncident(agency, incident.id)).rejects.toMatchObject({ code: "not_found" });
    const agencyIncidents = await tenantPrisma.incidentReport.findMany();
    expect(agencyIncidents.some((row) => row.description.includes("ALPHA-RLS"))).toBe(false);

    const asBeta = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.organization_id', ${beta.organizationId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.user_id', ${beta.userId}, true)`;
      await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
      return tx.project.findMany({ select: { name: true, organizationId: true } });
    });
    expect(asBeta.every((row) => row.organizationId === beta.organizationId)).toBe(true);
    expect(asBeta.some((row) => row.name === "ALPHA-RLS-PROJECT")).toBe(false);

    const identity = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.organization_id', ${beta.organizationId}, true)`;
      await tx.$executeRaw`SELECT set_config('app.user_id', ${beta.userId}, true)`;
      await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
      const rows = await tx.$queryRaw<Array<{ role_name: string; rolsuper: boolean; rolbypassrls: boolean }>>`
        SELECT current_user AS role_name, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user
      `;
      return rows[0];
    });
    expect(identity?.role_name).toBe("calsite_app");
    expect(identity?.rolsuper).toBe(false);
    expect(identity?.rolbypassrls).toBe(false);

    const session = await prisma.$queryRaw<Array<{ rolsuper: boolean }>>`
      SELECT rolsuper FROM pg_roles WHERE rolname = session_user
    `;
    if (!session[0]?.rolsuper) {
      await expect(
        prisma.$transaction(async (tx) => {
          await tx.$executeRawUnsafe("SET LOCAL ROLE calsite_app");
          await tx.$executeRawUnsafe("SET LOCAL row_security = off");
        }),
      ).rejects.toThrow(/permission denied|row_security/i);
    }

    const event = await prisma.auditEvent.findFirstOrThrow({ where: { organizationId: alpha.organizationId } });
    await expect(prisma.auditEvent.update({ where: { id: event.id }, data: { action: "tampered" } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditEvent.delete({ where: { id: event.id } })).rejects.toThrow(/append-only/);
  });
});
