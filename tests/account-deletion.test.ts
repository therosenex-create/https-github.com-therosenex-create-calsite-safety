import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { authenticate, deleteOwnAccount } from "../src/lib/services/accounts";
import { createEmployee, createIncident, createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

describe("account deletion", () => {
  it("removes the sign-in and keeps the company record", async () => {
    const admin = await createCompany();
    const other = await createCompany("Other Co");
    const project = await createProject(admin, projectInput());
    const incident = await createIncident(admin, {
      projectId: project.id,
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-11-02T08:15",
      location: "Gate",
      description: "A board slipped. The company record should stay.",
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
    });
    await createEmployee(admin, {
      firstName: "Ada",
      lastName: "Admin",
      email: admin.email,
      phone: "415-555-0100",
      jobTitle: "",
      trade: "",
      preferredLanguage: "en",
      hireDate: "",
      status: "ACTIVE",
    });
    await expect(
      deleteOwnAccount(admin, { currentPassword: "wrong-password-1", confirmDeletion: "yes" }),
    ).rejects.toMatchObject({ code: "current_password" });
    await expect(
      deleteOwnAccount(admin, { currentPassword: "Correct-Horse-1", confirmDeletion: "" }),
    ).rejects.toMatchObject({ code: "confirm_delete" });
    await deleteOwnAccount(admin, { currentPassword: "Correct-Horse-1", confirmDeletion: "yes" });
    expect(await authenticate(admin.email, "Correct-Horse-1")).toBeNull();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: admin.userId } });
    expect(user.name).toBe("Deleted account");
    expect(user.email).toBe(`deleted-${admin.userId}@deleted.invalid`);
    expect(user.email).not.toContain(admin.email);
    expect(await prisma.membership.count({ where: { userId: admin.userId } })).toBe(0);
    const kept = await prisma.incidentReport.findUniqueOrThrow({ where: { id: incident.id } });
    expect(kept.description).toContain("company record should stay");
    expect(await prisma.project.count({ where: { organizationId: admin.organizationId } })).toBe(1);
    const roster = await prisma.employee.findFirstOrThrow({ where: { organizationId: admin.organizationId, firstName: "Ada" } });
    expect(roster.email).toBeNull();
    expect(roster.phone).toBeNull();
    expect(roster.lastName).toBe("Admin");
    const otherUser = await prisma.user.findUniqueOrThrow({ where: { id: other.userId } });
    expect(otherUser.email).toBe(other.email);
  });

  it("refuses to delete the only admin while other people remain", async () => {
    const admin = await createCompany();
    await addWorker(admin);
    await expect(
      deleteOwnAccount(admin, { currentPassword: "Correct-Horse-1", confirmDeletion: "yes" }),
    ).rejects.toMatchObject({ code: "last_admin" });
    expect(await authenticate(admin.email, "Correct-Horse-1")).not.toBeNull();
  });
});
