import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { t } from "../src/lib/i18n";
import { adminSetPassword, authenticate, changePassword, inviteMember, revokeSessions } from "../src/lib/services/accounts";
import { createAdminResetLink, resetPasswordWithToken } from "../src/lib/services/password-reset";
import { addWorker, createCompany } from "./helpers";

const WORKER_PASSWORD = "Correct-Horse-2";
const TAKEN_PASSWORD = "Taken-Over-99";

describe("cross-company account takeover", () => {
  it("refuses to attach a person who already belongs to another company", async () => {
    const alpha = await createCompany("Alpha Concrete");
    const beta = await createCompany("Beta Fencing");
    const worker = await addWorker(alpha, `alpha-worker-${Date.now()}@example.test`);

    await expect(
      inviteMember(beta, {
        name: "Alpha Worker",
        email: worker.email,
        password: "Ignored-Password-1",
        role: "WORKER",
      }),
    ).rejects.toMatchObject({ code: "shared_account" });

    const memberships = await prisma.membership.findMany({ where: { userId: worker.userId } });
    expect(memberships.map((row) => row.organizationId)).toEqual([alpha.organizationId]);
    expect(await authenticate(worker.email, WORKER_PASSWORD)).toMatchObject({ id: worker.userId });
    expect(await authenticate(worker.email, TAKEN_PASSWORD)).toBeNull();
    expect(t("en", "errors.shared_account")).toMatch(/another company/i);
    expect(t("es", "errors.shared_account")).not.toBe("errors.shared_account");
  });

  it("refuses admin password, reset link, and session revoke when the person is also in another company", async () => {
    const alpha = await createCompany("Alpha Concrete");
    const beta = await createCompany("Beta Fencing");
    const worker = await addWorker(alpha, `shared-worker-${Date.now()}@example.test`);
    await prisma.membership.create({
      data: { userId: worker.userId, organizationId: beta.organizationId, role: "WORKER" },
    });
    const before = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });

    await expect(adminSetPassword(beta, worker.userId, TAKEN_PASSWORD)).rejects.toMatchObject({ code: "shared_account" });
    await expect(adminSetPassword(alpha, worker.userId, TAKEN_PASSWORD)).rejects.toMatchObject({ code: "shared_account" });
    await expect(createAdminResetLink(beta, worker.userId, "https://calsite.test")).rejects.toMatchObject({ code: "shared_account" });
    await expect(revokeSessions(beta, worker.userId)).rejects.toMatchObject({ code: "shared_account" });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });
    expect(after.sessionVersion).toBe(before.sessionVersion);
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(await prisma.passwordResetToken.count({ where: { userId: worker.userId } })).toBe(0);
    expect(await authenticate(worker.email, WORKER_PASSWORD)).toMatchObject({ id: worker.userId });

    await changePassword(worker, {
      currentPassword: WORKER_PASSWORD,
      password: "Own-Password-99",
      confirmPassword: "Own-Password-99",
    });
    expect(await authenticate(worker.email, "Own-Password-99")).toMatchObject({ id: worker.userId });
    const signedIn = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });
    await revokeSessions(worker, worker.userId);
    const selfRevoked = await prisma.user.findUniqueOrThrow({ where: { id: worker.userId } });
    expect(selfRevoked.sessionVersion).toBe(signedIn.sessionVersion + 1);
  });

  it("still invites, resets, and revokes a person who belongs only to this company", async () => {
    const admin = await createCompany("Same Co");
    const email = `new-worker-${Date.now()}@example.test`;
    const membership = await inviteMember(admin, {
      name: "New Person",
      email,
      password: WORKER_PASSWORD,
      role: "WORKER",
    });
    expect(membership.organizationId).toBe(admin.organizationId);
    expect(await authenticate(email, WORKER_PASSWORD)).toMatchObject({ id: membership.userId });

    await expect(
      inviteMember(admin, { name: "New Person", email, password: WORKER_PASSWORD, role: "WORKER" }),
    ).rejects.toMatchObject({ code: "email_taken" });

    const before = await prisma.user.findUniqueOrThrow({ where: { id: membership.userId } });
    await adminSetPassword(admin, membership.userId, TAKEN_PASSWORD);
    expect(await authenticate(email, TAKEN_PASSWORD)).toMatchObject({ id: membership.userId });
    expect(await authenticate(email, WORKER_PASSWORD)).toBeNull();

    const { link } = await createAdminResetLink(admin, membership.userId, "https://calsite.test");
    const token = new URL(link).searchParams.get("token") ?? "";
    await resetPasswordWithToken({ token, password: "Reset-Link-99", confirmPassword: "Reset-Link-99" });
    expect(await authenticate(email, "Reset-Link-99")).toMatchObject({ id: membership.userId });

    const mid = await prisma.user.findUniqueOrThrow({ where: { id: membership.userId } });
    await revokeSessions(admin, membership.userId);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: membership.userId } });
    expect(after.sessionVersion).toBeGreaterThan(before.sessionVersion);
    expect(after.sessionVersion).toBe(mid.sessionVersion + 1);
  });
});
