import type { Actor } from "../src/lib/actor";
import { prisma } from "../src/lib/db";
import { IIPP_ELEMENTS } from "../src/lib/iipp-template";
import { inviteMember, registerCompany } from "../src/lib/services/accounts";

let sequence = 0;

export async function createCompany(name = "Test Builders", accountType: "CONTRACTOR" | "AGENCY" = "CONTRACTOR"): Promise<Actor> {
  sequence += 1;
  const actor = await registerCompany({
    companyName: name,
    accountType,
    name: "Ada Admin",
    email: `ada-${sequence}-${Date.now()}@example.com`,
    password: "Correct-Horse-1",
    confirmPassword: "Correct-Horse-1",
  });
  if (accountType === "CONTRACTOR") {
    await prisma.organization.update({
      where: { id: actor.organizationId },
      data: { regulatoryPackCode: "CA" },
    });
    const program = await prisma.iippProgram.findUnique({ where: { organizationId: actor.organizationId } });
    if (program) {
      await prisma.iippProgram.update({ where: { id: program.id }, data: { packCode: "CA" } });
      for (const element of IIPP_ELEMENTS) {
        await prisma.iippElement.updateMany({
          where: { programId: program.id, key: element.key },
          data: { citation: element.citation },
        });
      }
    }
  }
  return actor;
}

export async function addWorker(admin: Actor, email = `worker-${Date.now()}@example.com`): Promise<Actor> {
  const membership = await inviteMember(admin, {
    name: "Wes Worker",
    email,
    password: "Correct-Horse-2",
    role: "WORKER",
  });
  return {
    userId: membership.userId,
    organizationId: admin.organizationId,
    role: "WORKER",
    email,
    name: "Wes Worker",
    organizationName: admin.organizationName,
    isDemonstration: false,
    orgKind: admin.orgKind,
    access: admin.access,
  };
}

export function projectInput(overrides: Record<string, string> = {}) {
  return {
    name: "Market Street TI",
    jobsiteName: "Market",
    streetAddress: "100 Market Street",
    city: "San Francisco",
    county: "San Francisco",
    state: "CA",
    postalCode: "94105",
    ownerType: "PRIVATE",
    ownerName: "Demo Owner",
    publicWorksStatus: "UNKNOWN",
    publicWorksRationale: "",
    description: "Tenant improvement",
    scopeOfWork: "Interior build-out",
    status: "ACTIVE",
    startDate: "2026-11-02",
    endDate: "",
    jurisdictionConfirmed: "no",
    ...overrides,
  };
}

export async function createAgency(name = "City of Fresno Public Works"): Promise<Actor> {
  return createCompany(name, "AGENCY");
}

export function asRole(actor: Actor, role: Actor["role"]): Actor {
  return { ...actor, role };
}
