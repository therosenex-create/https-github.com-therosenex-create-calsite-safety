import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/db";
import { PACKET_PDF_DEMO, PACKET_PDF_DISCLAIMER } from "../src/lib/packets/pdf";
import { addPacketItem, createPacket, exportPacketPdf } from "../src/lib/services/packets";
import { formatPacific } from "../src/lib/time";
import { createProject } from "../src/lib/services/work";
import { addWorker, createCompany, projectInput } from "./helpers";

function decodeHex(value: string) {
  return [...value.matchAll(/<([0-9A-Fa-f\s]+)>/g)].map((match) => {
    const hex = match[1].replace(/\s+/g, "");
    if (hex.length < 2 || hex.length % 2 !== 0) return "";
    return Buffer.from(hex, "hex").toString("latin1");
  }).join("\n");
}

function pdfText(bytes: Buffer) {
  const raw = bytes.toString("latin1");
  const parts = [raw, decodeHex(raw)];
  for (const match of raw.matchAll(/stream\r?\n([\s\S]*?)endstream/g)) {
    try {
      const inflated = inflateSync(Buffer.from(match[1], "latin1")).toString("latin1");
      parts.push(inflated, decodeHex(inflated));
    } catch {
      // A stream that is not flate-compressed stays in the raw bytes.
    }
  }
  return parts.join("\n");
}

describe("evidence packet PDF", () => {
  it("contains the index and the disclaimer, and another company cannot download it", async () => {
    const admin = await createCompany("Packet PDF Co");
    const other = await createCompany("Packet Other Co");
    const worker = await addWorker(admin);
    const project = await createProject(admin, projectInput({ name: "Packet Job" }));
    const meeting = await prisma.safetyMeeting.create({
      data: {
        organizationId: admin.organizationId,
        projectId: project.id,
        createdById: admin.userId,
        title: "Ladder setup",
        topic: "Ladders",
        scheduledAt: new Date("2026-12-03T16:00:00.000Z"),
        leaderName: "Ada Admin",
      },
    });
    const packet = await createPacket(admin, {
      projectId: project.id,
      title: "December packet",
      purposeNote: "Records for this jobsite\u00a0\u2014 the crew\u2019s notes.\rSecond line of the note.",
    });
    await addPacketItem(admin, { packetId: packet.id, kind: "MEETING", recordId: meeting.id });

    await expect(exportPacketPdf(worker, packet.id)).rejects.toMatchObject({ code: "forbidden" });
    expect(await prisma.evidencePacketPdf.count({ where: { packetId: packet.id } })).toBe(0);

    const file = await exportPacketPdf(admin, packet.id);
    expect(file.bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const text = pdfText(file.bytes);
    expect(text).toContain("Index");
    expect(text).toContain("Ladder setup");
    expect(text).toContain(PACKET_PDF_DISCLAIMER);
    expect(text).toContain("not proof of legal compliance");
    expect(text).toContain("Records for this jobsite - the crew's notes.");
    expect(text).toContain("Second line of the note.");
    expect(text).not.toContain("notes. Second");
    const storedPacket = await prisma.evidencePacket.findUniqueOrThrow({ where: { id: packet.id } });
    expect(text).toContain(formatPacific("en", storedPacket.createdAt));

    const demo = await exportPacketPdf({ ...admin, isDemonstration: true }, packet.id);
    expect(pdfText(demo.bytes)).toContain(PACKET_PDF_DEMO);

    const stored = await prisma.evidencePacketPdf.findFirstOrThrow({ where: { id: file.id } });
    expect(stored.organizationId).toBe(admin.organizationId);
    expect(stored.byteSize).toBe(file.bytes.byteLength);

    await expect(exportPacketPdf(other, packet.id)).rejects.toMatchObject({ code: "not_found" });
    expect(await prisma.evidencePacketPdf.count({ where: { organizationId: other.organizationId } })).toBe(0);
  });
});