import { describe, expect, it } from "vitest";
import { attachInspectionPhoto, createDocument, createInspection, createProject, readDocumentFile, saveChecklist } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

describe("inspection photos", () => {
  it("keeps a checklist photo inside the company that took it", async () => {
    const alpha = await createCompany("Alpha Photos");
    const beta = await createCompany("Beta Photos");
    const worker = await addWorker(alpha);
    const project = await createProject(alpha, projectInput({ name: "PHOTO-JOB" }));
    const inspection = await createInspection(alpha, {
      projectId: project.id,
      category: "housekeeping",
      inspectedAt: "2026-12-12T09:30",
      inspectorName: "Chris Ortega",
      location: "Lobby",
      summary: "Walkway check",
      status: "OPEN",
    });

    await saveChecklist(worker, inspection.id, [{ key: "debris", result: "YES", note: "Swept" }]);
    await expect(
      createDocument(worker, { title: "Nope", category: "other", description: "", projectId: "" }),
    ).rejects.toMatchObject({ code: "forbidden" });

    const photo = await attachInspectionPhoto(worker, inspection.id, {
      name: "walk.jpg",
      mimeType: "image/jpeg",
      bytes: jpeg,
    });
    expect(photo.inspectionId).toBe(inspection.id);
    expect(photo.storageProvider).toBe("DATABASE");

    const own = await readDocumentFile(alpha, photo.id);
    expect(Buffer.from(own.contentBytes).subarray(0, 3)).toEqual(Buffer.from(jpeg.subarray(0, 3)));
    await expect(readDocumentFile(beta, photo.id)).rejects.toMatchObject({ code: "not_found" });
    await expect(
      attachInspectionPhoto(beta, inspection.id, { name: "x.jpg", mimeType: "image/jpeg", bytes: jpeg }),
    ).rejects.toMatchObject({ code: "not_found" });

    const tooBig = Buffer.alloc(8 * 1024 * 1024 + 1);
    tooBig[0] = 0xff;
    tooBig[1] = 0xd8;
    tooBig[2] = 0xff;
    await expect(
      attachInspectionPhoto(worker, inspection.id, { name: "big.jpg", mimeType: "image/jpeg", bytes: tooBig }),
    ).rejects.toMatchObject({ code: "file_too_large" });
    await expect(
      attachInspectionPhoto(worker, inspection.id, { name: "note.pdf", mimeType: "application/pdf", bytes: Buffer.from("%PDF-1.4") }),
    ).rejects.toMatchObject({ code: "photo_type" });
    const lapsed = { ...worker, access: { ...worker.access, writable: false } };
    await expect(
      attachInspectionPhoto(lapsed, inspection.id, { name: "walk.jpg", mimeType: "image/jpeg", bytes: jpeg }),
    ).rejects.toMatchObject({ code: "subscription_inactive" });
  });
});
