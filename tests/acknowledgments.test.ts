import { describe, expect, it } from "vitest";
import { prisma, bindTenant, tenantPrisma } from "../src/lib/db";
import {
  acknowledgeOwnRecord,
  acknowledgmentDetailHeading,
  acknowledgmentListLabel,
  acknowledgmentTypeAddsInfo,
  listPendingAcknowledgments,
  listRecordAcknowledgments,
} from "../src/lib/services/acknowledgments";
import { t } from "../src/lib/i18n";
import { createEmployee, createProject, createTraining } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

async function workerWithEmployee(admin: Awaited<ReturnType<typeof createCompany>>, email: string) {
  const worker = await addWorker(admin, email);
  const employee = await createEmployee(admin, {
    firstName: "Wes",
    lastName: "Worker",
    email,
    phone: "",
    jobTitle: "Crew",
    trade: "Labor",
    preferredLanguage: "en",
    hireDate: "",
    status: "ACTIVE",
    workerType: "W2",
  });
  return { worker, employee };
}

describe("worker record acknowledgments", () => {
  it("lets a worker acknowledge only their own training and keeps a second acknowledgment from adding a row", async () => {
    const admin = await createCompany("Ack Co");
    const otherAdmin = await createCompany("Ack Other");
    const { worker, employee } = await workerWithEmployee(admin, `ack-worker-${Date.now()}@example.test`);
    const other = await workerWithEmployee(admin, `ack-other-${Date.now()}@example.test`);
    const outsider = await workerWithEmployee(otherAdmin, `ack-out-${Date.now()}@example.test`);
    const project = await createProject(admin, projectInput({ name: "Ack Job" }));
    const own = await createTraining(admin, {
      employeeId: employee.id,
      projectId: project.id,
      topic: "Heat illness orientation",
      provider: "Company",
      completedOn: "2026-12-01",
      expiresOn: "",
      evidenceNote: "",
    });
    const theirs = await createTraining(admin, {
      employeeId: other.employee.id,
      projectId: project.id,
      topic: "Other worker training",
      provider: "Company",
      completedOn: "2026-12-01",
      expiresOn: "",
      evidenceNote: "",
    });

    const pending = await listPendingAcknowledgments(worker);
    expect(pending.some((row) => row.kind === "TRAINING" && row.recordId === own.id && !row.acknowledged)).toBe(true);
    expect(pending.some((row) => row.recordId === theirs.id)).toBe(false);

    const first = await acknowledgeOwnRecord(worker, { kind: "TRAINING", recordId: own.id, language: "en", confirmed: "yes" });
    const second = await acknowledgeOwnRecord(worker, { kind: "TRAINING", recordId: own.id, language: "es", confirmed: "yes" });
    expect(second.id).toBe(first.id);
    expect(await prisma.recordAcknowledgment.count({ where: { recordId: own.id } })).toBe(1);

    await expect(
      acknowledgeOwnRecord(worker, { kind: "TRAINING", recordId: theirs.id, language: "en", confirmed: "yes" }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      acknowledgeOwnRecord(outsider.worker, { kind: "TRAINING", recordId: own.id, language: "en", confirmed: "yes" }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      acknowledgeOwnRecord(admin, { kind: "TRAINING", recordId: own.id, language: "en", confirmed: "yes" }),
    ).rejects.toMatchObject({ code: "forbidden" });
    await expect(
      acknowledgeOwnRecord(worker, { kind: "TRAINING", recordId: own.id, language: "en", confirmed: "no" }),
    ).rejects.toMatchObject({ code: "confirm_record_ack" });

    const managerView = await listRecordAcknowledgments(admin, "TRAINING", own.id);
    expect(managerView).toHaveLength(1);
    expect(managerView[0]?.employeeId).toBe(employee.id);
    await expect(listRecordAcknowledgments(worker, "TRAINING", own.id)).rejects.toMatchObject({ code: "forbidden" });

    bindTenant(otherAdmin);
    expect(await tenantPrisma.recordAcknowledgment.findMany({ where: { recordId: own.id } })).toEqual([]);

    await expect(
      prisma.recordAcknowledgment.update({ where: { id: first.id }, data: { attestation: "changed" } }),
    ).rejects.toThrow(/append-only/);
  });

  it("lets a worker acknowledge the current IIPP and code of safe practices for this company only", async () => {
    const admin = await createCompany("Ack IIPP Co");
    const { worker } = await workerWithEmployee(admin, `ack-iipp-${Date.now()}@example.test`);
    await prisma.safetyDocument.create({
      data: {
        organizationId: admin.organizationId,
        createdById: admin.userId,
        title: "Code of safe practices",
        category: "code_of_safe_practices",
        description: "Company code for the crew.",
      },
    });
    const pending = await listPendingAcknowledgments(worker);
    const iipp = pending.find((row) => row.kind === "IIPP");
    const code = pending.find((row) => row.kind === "CODE_OF_SAFE_PRACTICES");
    expect(iipp).toBeTruthy();
    expect(code).toBeTruthy();
    await acknowledgeOwnRecord(worker, { kind: "IIPP", recordId: iipp!.recordId, language: "es", confirmed: "yes" });
    await acknowledgeOwnRecord(worker, { kind: "CODE_OF_SAFE_PRACTICES", recordId: code!.recordId, language: "en", confirmed: "yes" });
    expect((await listRecordAcknowledgments(admin, "IIPP", iipp!.recordId)).length).toBe(1);
    expect((await listRecordAcknowledgments(admin, "CODE_OF_SAFE_PRACTICES", code!.recordId)).length).toBe(1);
  });

  it("does not repeat the type label when the record title is the type name", () => {
    expect(acknowledgmentListLabel("en", "CODE_OF_SAFE_PRACTICES", "Code of safe practices")).toBe("Code of safe practices");
    expect(acknowledgmentListLabel("es", "CODE_OF_SAFE_PRACTICES", "Code of safe practices")).toBe("Código de prácticas seguras");
    expect(acknowledgmentListLabel("en", "TRAINING", "Heat illness orientation")).toBe("Training: Heat illness orientation");
    expect(acknowledgmentTypeAddsInfo("en", "CODE_OF_SAFE_PRACTICES", "Code of safe practices")).toBe(false);
    expect(acknowledgmentTypeAddsInfo("es", "CODE_OF_SAFE_PRACTICES", "Code of safe practices")).toBe(false);
    expect(acknowledgmentDetailHeading("es", "CODE_OF_SAFE_PRACTICES", "Code of safe practices")).toBe("Código de prácticas seguras");
    expect(acknowledgmentDetailHeading("es", "TRAINING", "Heat illness orientation")).toBe("Heat illness orientation");
    expect(acknowledgmentTypeAddsInfo("en", "TRAINING", "Heat illness orientation")).toBe(true);
    expect(t("es", "ack.confirm")).toBe("Confirmo que leí este registro.");
    expect(t("es", "ack.confirm")).not.toMatch(/Acuso/);
    expect(t("es", "ack.already")).not.toMatch(/acus/);
    expect(t("es", "ack.done")).not.toMatch(/acusado/);
    expect(t("es", "errors.confirm_record_ack")).not.toMatch(/acusa/);
  });
});
