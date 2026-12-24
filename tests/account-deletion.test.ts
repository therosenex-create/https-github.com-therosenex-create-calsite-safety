import { describe, expect, it } from "vitest";
import { PRODUCT_NAME, WORKSPACE_DELETE_PHRASE } from "../src/lib/brand";
import { prisma } from "../src/lib/db";
import { sha256 } from "../src/lib/fingerprint";
import { t } from "../src/lib/i18n";
import { privacySections } from "../src/lib/privacy-copy";
import { webManifest } from "../src/lib/pwa-manifest";
import { authenticate, deleteOwnAccount, inviteMember } from "../src/lib/services/accounts";
import { receiveDeletionRequest, submitDeletionRequest } from "../src/lib/services/privacy";
import { acknowledgeOwnAttendance, createEmployee, createIncident, createMeeting, createProject, setAttendance } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

const PASSWORD = "Correct-Horse-1";

function recordCancel(canceled: string[]) {
  return async (id: string) => {
    canceled.push(id);
    return { id, status: "active", cancelAtPeriodEnd: true };
  };
}

function confirm(extra: Record<string, string> = {}) {
  return { currentPassword: PASSWORD, confirmDeletion: "yes", confirmWorkspace: "", ...extra };
}

describe("account deletion", () => {
  it("removes the sign-in, closes a sole trial workspace, and keeps the company record", async () => {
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
    await prisma.passwordResetToken.create({
      data: {
        userId: admin.userId,
        tokenHash: sha256(`reset-${admin.userId}`),
        origin: "SELF_SERVICE",
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const canceled: string[] = [];
    await expect(deleteOwnAccount(admin, { currentPassword: "wrong-password-1", confirmDeletion: "yes" }, { cancelSubscription: recordCancel(canceled) })).rejects.toMatchObject({ code: "current_password" });
    await expect(deleteOwnAccount(admin, { currentPassword: PASSWORD, confirmDeletion: "" })).rejects.toMatchObject({ code: "confirm_delete" });
    await deleteOwnAccount(admin, confirm(), { cancelSubscription: recordCancel(canceled) });
    expect(canceled).toEqual([]);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: admin.userId } });
    expect(user.name).toBe("Deleted account");
    expect(user.email).toBe(`deleted-${admin.userId}@deleted.invalid`);
    expect(user.email).not.toContain(admin.email);
    expect(user.sessionVersion).toBeGreaterThan(0);
    expect(await prisma.membership.count({ where: { userId: admin.userId } })).toBe(0);
    expect(await prisma.passwordResetToken.count({ where: { userId: admin.userId } })).toBe(0);
    expect(await prisma.loginAttempt.count({ where: { email: admin.email } })).toBe(0);
    expect(await authenticate(admin.email, PASSWORD)).toBeNull();
    const kept = await prisma.incidentReport.findUniqueOrThrow({ where: { id: incident.id } });
    expect(kept.description).toContain("company record should stay");
    expect(await prisma.project.count({ where: { organizationId: admin.organizationId } })).toBe(1);
    const roster = await prisma.employee.findFirstOrThrow({ where: { organizationId: admin.organizationId, firstName: "Ada" } });
    expect(roster.email).toBeNull();
    expect(roster.phone).toBeNull();
    expect(roster.lastName).toBe("Admin");
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: admin.organizationId } });
    expect(org.closedAt).not.toBeNull();
    const subscription = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(subscription.status).toBe("CANCELED");
    expect(subscription.stripeSubscriptionId).toBeNull();
    const otherUser = await prisma.user.findUniqueOrThrow({ where: { id: other.userId } });
    expect(otherUser.email).toBe(other.email);
  });

  it("refuses to delete the only admin while other people remain", async () => {
    const admin = await createCompany();
    await addWorker(admin);
    await expect(deleteOwnAccount(admin, confirm())).rejects.toMatchObject({ code: "last_admin" });
    expect(await authenticate(admin.email, PASSWORD)).not.toBeNull();
  });

  it("rate-limits repeated wrong passwords and still accepts the right one before the cap", async () => {
    const admin = await createCompany();
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await expect(deleteOwnAccount(admin, { currentPassword: "wrong-password-1", confirmDeletion: "yes" })).rejects.toMatchObject({ code: "current_password" });
    }
    await deleteOwnAccount(admin, confirm());
    expect(await prisma.user.findUniqueOrThrow({ where: { id: admin.userId } })).toMatchObject({ name: "Deleted account" });
  });

  it("locks the delete form after eight wrong passwords", async () => {
    const admin = await createCompany();
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await expect(deleteOwnAccount(admin, { currentPassword: "wrong-password-1", confirmDeletion: "yes" })).rejects.toMatchObject({ code: "current_password" });
    }
    await expect(deleteOwnAccount(admin, confirm())).rejects.toMatchObject({ code: "rate_limited" });
    expect(await authenticate(admin.email, PASSWORD)).not.toBeNull();
  });

  it("cancels a live Stripe subscription when the only member types DELETE WORKSPACE", async () => {
    const admin = await createCompany();
    const stripeSubscriptionId = `sub_delete_${admin.organizationId}`;
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: { status: "ACTIVE", stripeCustomerId: `cus_delete_${admin.organizationId}`, stripeSubscriptionId },
    });
    const incident = await createIncident(admin, {
      projectId: "",
      type: "INJURY",
      severity: "LOW",
      occurredAt: "2026-12-01T09:00",
      location: "Yard",
      description: "Sprain noted by the company. This narrative stays.",
      immediateActions: "",
      peopleInvolved: "",
      investigationNotes: "Sensitive note stays with the company record.",
      status: "OPEN",
    });
    const canceled: string[] = [];
    await expect(deleteOwnAccount(admin, confirm(), { cancelSubscription: recordCancel(canceled) })).rejects.toMatchObject({ code: "billing_blocks_deletion" });
    expect(canceled).toEqual([]);
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("ACTIVE");

    await expect(
      deleteOwnAccount(admin, confirm({ confirmWorkspace: "delete workspace" }), {
        cancelSubscription: async () => {
          throw new Error("stripe down");
        },
      }),
    ).rejects.toMatchObject({ code: "billing_blocks_deletion" });

    await expect(
      deleteOwnAccount(admin, confirm({ confirmWorkspace: WORKSPACE_DELETE_PHRASE }), {
        cancelSubscription: async () => {
          throw new Error("stripe down");
        },
      }),
    ).rejects.toMatchObject({ code: "billing_cancel_failed" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.userId } })).email).toBe(admin.email);
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("ACTIVE");

    await deleteOwnAccount(admin, confirm({ confirmWorkspace: WORKSPACE_DELETE_PHRASE }), {
      cancelSubscription: recordCancel(canceled),
    });
    expect(canceled).toEqual([stripeSubscriptionId]);
    const subscription = await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } });
    expect(subscription.status).toBe("ACTIVE");
    expect(subscription.cancelAtPeriodEnd).toBe(true);
    expect(subscription.lastEventAt).not.toBeNull();
    const org = await prisma.organization.findUniqueOrThrow({ where: { id: admin.organizationId } });
    expect(org.closedAt).not.toBeNull();
    const kept = await prisma.incidentReport.findUniqueOrThrow({ where: { id: incident.id } });
    expect(kept.description).toContain("narrative stays");
    expect(kept.investigationNotes).toContain("Sensitive note");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.userId } })).name).toBe("Deleted account");
  });

  it("leaves billing alone when a worker deletes and an admin remains", async () => {
    const admin = await createCompany();
    const workerEmail = `wes-${Date.now()}@example.com`;
    const worker = await addWorker(admin, workerEmail);
    await prisma.subscription.update({
      where: { organizationId: admin.organizationId },
      data: { status: "ACTIVE", stripeCustomerId: `cus_worker_${admin.organizationId}`, stripeSubscriptionId: `sub_worker_${admin.organizationId}` },
    });
    const canceled: string[] = [];
    await deleteOwnAccount(worker, { currentPassword: "Correct-Horse-2", confirmDeletion: "yes" }, { cancelSubscription: recordCancel(canceled) });
    expect(canceled).toEqual([]);
    expect((await prisma.subscription.findUniqueOrThrow({ where: { organizationId: admin.organizationId } })).status).toBe("ACTIVE");
    expect((await prisma.organization.findUniqueOrThrow({ where: { id: admin.organizationId } })).closedAt).toBeNull();
    expect(await authenticate(admin.email, PASSWORD)).not.toBeNull();
    expect(await authenticate(workerEmail, "Correct-Horse-2")).toBeNull();
  });

  it("leaves attendance and signatures in place when a worker deletes the sign-in", async () => {
    const admin = await createCompany();
    const workerEmail = `luz-${Date.now()}@example.com`;
    const worker = await addWorker(admin, workerEmail);
    const employee = await createEmployee(admin, {
      firstName: "Luz",
      lastName: "Martinez",
      email: workerEmail,
      phone: "510-555-0100",
      jobTitle: "Carpenter",
      trade: "Carpentry",
      preferredLanguage: "es",
      hireDate: "",
      status: "ACTIVE",
    });
    const project = await createProject(admin, projectInput());
    const meeting = await createMeeting(admin, {
      projectId: project.id,
      title: "Tailgate — shade and water",
      topic: "Heat",
      language: "es",
      scheduledAt: "2026-11-02T07:00",
      leaderName: "Andre Blake",
      policyBasis: "COMPANY_POLICY",
      requirementCode: "",
      discussionPoints: "Where the water is.",
      workerQuestions: "",
      followUp: "",
      notes: "",
      status: "SCHEDULED",
    });
    await setAttendance(admin, meeting.id, [employee.id]);
    await acknowledgeOwnAttendance(worker, meeting.id);
    const signature = await prisma.signatureEvent.create({
      data: {
        organizationId: admin.organizationId,
        recordType: "TAILGATE",
        recordId: meeting.id,
        employeeId: employee.id,
        userId: worker.userId,
        signerName: "Luz Martinez",
        roleLabel: "worker",
        attestationText: "I attended this tailgate.",
        attestationLang: "en",
        method: "pin+drawn",
        signatureImage: Buffer.from("png"),
        strokes: [[{ x: 1, y: 1 }, { x: 8, y: 4 }]],
        typedName: "Luz Martinez",
        recordHash: sha256(`record-${meeting.id}`),
        eventHash: sha256(`event-${worker.userId}`),
      },
    });
    await deleteOwnAccount(worker, { currentPassword: "Correct-Horse-2", confirmDeletion: "yes" });
    const attendance = await prisma.meetingAttendance.findMany({ where: { meetingId: meeting.id } });
    expect(attendance).toHaveLength(1);
    expect(attendance[0]?.present).toBe(true);
    const kept = await prisma.signatureEvent.findUniqueOrThrow({ where: { id: signature.id } });
    expect(kept.signerName).toBe("Luz Martinez");
    expect(kept.userId).toBe(worker.userId);
    const roster = await prisma.employee.findUniqueOrThrow({ where: { id: employee.id } });
    expect(roster.lastName).toBe("Martinez");
    expect(roster.email).toBeNull();
    expect(roster.phone).toBeNull();
  });
});

describe("closed workspace", () => {
  it("refuses a new member after the workspace is closed", async () => {
    const admin = await createCompany();
    await prisma.organization.update({ where: { id: admin.organizationId }, data: { closedAt: new Date() } });
    await expect(
      inviteMember(admin, { name: "New Person", email: `new-${Date.now()}@example.com`, password: "Correct-Horse-3", role: "WORKER" }),
    ).rejects.toMatchObject({ code: "workspace_closed" });
    expect(await prisma.membership.count({ where: { organizationId: admin.organizationId } })).toBe(1);
  });
});

describe("public deletion requests", () => {
  it("stores a request without keeping the raw IP, and ignores a honeypot", async () => {
    const ip = "203.0.113.50";
    const result = await receiveDeletionRequest(
      {
        name: "Ada Admin",
        email: "Ada.Request@Example.com",
        message: "Please delete the sign-in on this email.",
        confirmRequest: "yes",
        website: "",
      },
      ip,
    );
    expect(result.stored).toBe(true);
    expect(result.mailed).toBe(false);
    const row = await prisma.deletionRequest.findFirstOrThrow({ where: { email: "ada.request@example.com" } });
    expect(row.ipHash).toBe(sha256(ip));
    expect(row.ipHash).not.toContain("203");
    expect(row.message).toContain("Please delete");
    const ignored = await submitDeletionRequest(
      { name: "Bot", email: "bot@example.com", message: "", confirmRequest: "yes", website: "https://spam.example" },
      { ip },
    );
    expect(ignored.stored).toBe(false);
    expect(await prisma.deletionRequest.count({ where: { email: "bot@example.com" } })).toBe(0);
    await expect(receiveDeletionRequest({ name: "Ada", email: "ada.request@example.com", message: "", confirmRequest: "", website: "" }, ip)).rejects.toMatchObject({ code: "confirm_request" });
  });

  it("rate-limits the public form by address", async () => {
    const ip = "198.51.100.20";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await receiveDeletionRequest(
        { name: "Ada Admin", email: `req-${attempt}-${Date.now()}@example.com`, message: "", confirmRequest: "yes", website: "" },
        ip,
      );
    }
    await expect(
      receiveDeletionRequest({ name: "Ada Admin", email: "one-more@example.com", message: "", confirmRequest: "yes", website: "" }, ip),
    ).rejects.toMatchObject({ code: "rate_limited" });
  });
});

describe("privacy copy and product name", () => {
  it("covers the store and CCPA topics in English and Spanish", () => {
    expect(t("en", "brand")).toBe(PRODUCT_NAME);
    expect(t("es", "brand")).toBe(PRODUCT_NAME);
    expect(webManifest.name).toBe(PRODUCT_NAME);
    expect(webManifest.short_name).toBe(PRODUCT_NAME);
    expect(t("es", "account.delete")).toBe("Eliminar acceso");
    expect(t("es", "account.workspaceHint")).toContain(WORKSPACE_DELETE_PHRASE);
    expect(t("en", "privacy.requestSaved")).toContain("info@fieldbrim.com");
    for (const locale of ["en", "es"] as const) {
      const text = privacySections.flatMap((section) => section.paragraphs.map((paragraph) => paragraph[locale])).join("\n");
      expect(text).toContain(PRODUCT_NAME);
      expect(text).toContain("info@fieldbrim.com");
      expect(text).toContain("Stripe");
      expect(text).toContain("Resend");
      expect(text).toContain("Neon");
      expect(text).toContain("Netlify");
      expect(text).toContain("Anthropic");
      expect(text).toContain("8 CCR §14300.33");
      expect(text).toContain("8 CCR §3203(b)(2)");
      expect(text).toMatch(/GPS|latitud/i);
      expect(text).toMatch(/injury|lesión/i);
      expect(text).toMatch(/service worker/i);
      expect(text).toContain(WORKSPACE_DELETE_PHRASE);
    }
    const spanish = privacySections.flatMap((section) => [section.heading.es, ...section.paragraphs.map((paragraph) => paragraph.es)]).join("\n");
    expect(spanish).not.toMatch(/Site Safety/);
    expect(spanish.length).toBeGreaterThan(500);
  });
});
