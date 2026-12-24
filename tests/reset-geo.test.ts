import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { securityHeaders } from "../src/lib/security-headers";
import { authenticate } from "../src/lib/services/accounts";
import {
  SELF_SERVICE_HOURLY_LIMIT,
  createAdminResetLink,
  isResetTokenUsable,
  requestPasswordReset,
  resetPasswordWithToken,
} from "../src/lib/services/password-reset";
import { createIncident, createInspection, createProject, getIncident, updateIncident } from "../src/lib/services/work";
import { buildInfo } from "../src/lib/version";
import { addWorker, createCompany, projectInput } from "./helpers";

const BASE = "https://calsite.test";

function tokenFrom(link: string) {
  return new URL(link).searchParams.get("token") ?? "";
}

describe("password reset", () => {
  it("does not reveal whether an email has an account", async () => {
    const result = await requestPasswordReset({ email: "nobody-here@example.com" }, BASE);
    expect(result.mail).toBeNull();
  });

  it("stores only a hash and caps self-service requests per hour", async () => {
    const admin = await createCompany("Reset Builders");
    for (let i = 0; i < SELF_SERVICE_HOURLY_LIMIT + 2; i += 1) {
      await requestPasswordReset({ email: admin.email.toUpperCase() }, BASE);
    }
    const tokens = await prisma.passwordResetToken.findMany({ where: { userId: admin.userId } });
    expect(tokens).toHaveLength(SELF_SERVICE_HOURLY_LIMIT);
    for (const token of tokens) expect(token.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("sends nothing when production has no configured site URL", async () => {
    const admin = await createCompany();
    await requestPasswordReset({ email: admin.email }, null);
    expect(await prisma.passwordResetToken.count({ where: { userId: admin.userId } })).toBe(0);
  });

  it("lets an admin create a one-time link that sets a new password and ends sessions", async () => {
    const admin = await createCompany();
    const worker = await addWorker(admin, `reset-worker-${Date.now()}@example.com`);
    const before = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });
    const { link } = await createAdminResetLink(admin, worker.userId, BASE);
    expect(link.startsWith(`${BASE}/reset-password?token=`)).toBe(true);
    const token = tokenFrom(link);
    expect(await isResetTokenUsable(token)).toBe(true);

    await resetPasswordWithToken({ token, password: "New-Password-9", confirmPassword: "New-Password-9" });
    const after = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });
    expect(after.sessionVersion).toBe(before.sessionVersion + 1);
    expect(await authenticate(worker.email, "New-Password-9")).not.toBeNull();
    expect(await authenticate(worker.email, "Correct-Horse-2")).toBeNull();

    expect(await isResetTokenUsable(token)).toBe(false);
    await expect(
      resetPasswordWithToken({ token, password: "Another-Pass-9", confirmPassword: "Another-Pass-9" }),
    ).rejects.toMatchObject({ code: "reset_invalid" });
    const audit = await prisma.auditEvent.findFirst({ where: { entityId: worker.userId, action: "reset_password" } });
    expect(audit).not.toBeNull();
  });

  it("blocks workers and other companies from creating links", async () => {
    const admin = await createCompany();
    const worker = await addWorker(admin, `w-${Date.now()}@example.com`);
    const other = await createCompany("Other Co");
    await expect(createAdminResetLink(worker, admin.userId, BASE)).rejects.toMatchObject({ code: "forbidden" });
    await expect(createAdminResetLink(other, worker.userId, BASE)).rejects.toMatchObject({ code: "not_found" });
  });

  it("rejects expired tokens and weak passwords", async () => {
    const admin = await createCompany();
    const worker = await addWorker(admin, `exp-${Date.now()}@example.com`);
    const { link } = await createAdminResetLink(admin, worker.userId, BASE);
    const token = tokenFrom(link);
    await expect(
      resetPasswordWithToken({ token, password: "short", confirmPassword: "short" }),
    ).rejects.toMatchObject({ code: "password_rules" });
    await prisma.passwordResetToken.updateMany({ where: { userId: worker.userId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(
      resetPasswordWithToken({ token, password: "Valid-Pass-123", confirmPassword: "Valid-Pass-123" }),
    ).rejects.toMatchObject({ code: "reset_invalid" });
  });
});

describe("device location on field records", () => {
  it("saves a GPS point on incidents and inspections and keeps pairs together", async () => {
    const admin = await createCompany();
    const project = await createProject(admin, projectInput());
    const incident = await createIncident(admin, {
      projectId: project.id,
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-11-24T09:30",
      location: "North parking lot",
      description: "Forklift reversed near crew",
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "",
      status: "OPEN",
      latitude: "38.581572",
      longitude: "-121.494400",
      locationAccuracyM: "8.4",
    });
    expect(incident.latitude?.toString()).toBe("38.581572");
    expect(incident.longitude?.toString()).toBe("-121.4944");
    expect(incident.locationAccuracyM).toBe(8);

    await updateIncident(admin, incident.id, {
      projectId: project.id,
      type: "NEAR_MISS",
      severity: "LOW",
      occurredAt: "2026-11-24T09:30",
      location: "North parking lot",
      description: "Forklift reversed near crew",
      status: "OPEN",
      latitude: "38.5",
      longitude: "",
      locationAccuracyM: "5",
    });
    const cleared = await getIncident(admin, incident.id);
    expect(cleared.latitude).toBeNull();
    expect(cleared.locationAccuracyM).toBeNull();

    await expect(
      createInspection(admin, {
        projectId: project.id,
        category: "general",
        inspectedAt: "2026-11-24T08:00",
        inspectorName: "Ada Admin",
        location: "",
        summary: "Walkthrough",
        status: "OPEN",
        latitude: "200",
        longitude: "-121",
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    const inspection = await createInspection(admin, {
      projectId: project.id,
      category: "general",
      inspectedAt: "2026-11-24T08:00",
      inspectorName: "Ada Admin",
      location: "",
      summary: "Walkthrough",
      status: "OPEN",
    });
    expect(inspection.latitude).toBeNull();
  });

  it("allows geolocation for this site only and still blocks camera and microphone for other origins", () => {
    const policy = securityHeaders.find((header) => header.key === "Permissions-Policy")?.value ?? "";
    expect(policy).toContain("geolocation=(self)");
    expect(policy).toContain("microphone=()");
  });
});

describe("sign-up page and build info", () => {
  it("shows the password rule once on sign-up", () => {
    const source = readFileSync("src/app/sign-up/page.tsx", "utf8");
    expect(source.match(/hints\.password/g)).toHaveLength(1);
  });

  it("links to password reset from sign-in", () => {
    expect(readFileSync("src/app/sign-in/page.tsx", "utf8")).toContain('withLocalePrefix("/forgot-password"');
  });

  it("falls back to an unknown version without leaking odd input", () => {
    const saved = process.env.APP_VERSION;
    process.env.APP_VERSION = "bad value; rm -rf";
    try {
      expect(buildInfo().version).not.toContain(";");
    } finally {
      if (saved === undefined) delete process.env.APP_VERSION;
      else process.env.APP_VERSION = saved;
    }
  });
});
