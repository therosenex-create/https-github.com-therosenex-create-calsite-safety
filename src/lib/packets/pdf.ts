import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { PRODUCT_NAME } from "../brand";
import type { getPacketExport } from "../services/packets";
import { formatPacific } from "../time";

export const PACKET_PDF_DISCLAIMER = "This file is a company record. It is not proof of legal compliance.";
export const PACKET_PDF_DEMO = "Demonstration company record.";

type PacketView = Awaited<ReturnType<typeof getPacketExport>>;

function pdfSafe(value: string) {
  return value
    .replaceAll("\r\n", "\n")
    .replaceAll("\r", "\n")
    .replaceAll("\u00a0", " ")
    .replaceAll("\u2014", "-")
    .replaceAll("\u2013", "-")
    .replaceAll("\u2018", "'")
    .replaceAll("\u2019", "'")
    .replaceAll("\u201c", '"')
    .replaceAll("\u201d", '"')
    .replaceAll("\u2026", "...")
    .replace(/[^\n\r\t\x20-\x7e\u00a1-\u00ff]/g, "?");
}

export function packetPdfLines(view: PacketView, options: { demonstration?: boolean } = {}) {
  const lines = [
    ...(options.demonstration ? [PACKET_PDF_DEMO] : []),
    PRODUCT_NAME,
    view.packet.title,
    view.packet.project?.name ?? "No project",
    formatPacific("en", view.packet.createdAt),
    view.packet.purposeNote,
    "Index",
  ];
  view.included.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.kind} - ${item.label}`);
  });
  lines.push("Records");
  for (const item of view.included) {
    lines.push(`${item.kind} - ${item.label}`);
    if (item.state === "included" && item.detail) lines.push(item.detail);
    if (item.state === "withheld") lines.push("Withheld from this role.");
    if (item.state === "missing") lines.push("The linked record is no longer in this company.");
  }
  lines.push(PACKET_PDF_DISCLAIMER);
  return lines;
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  for (const paragraph of pdfSafe(text).split(/\r?\n/)) {
    const words = paragraph.split(/[ \t]+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines.length > 0 ? lines : [""];
}

export async function buildPacketPdf(view: PacketView, options: { demonstration?: boolean } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([612, 792]);
  let y = 750;
  const drawFooter = (target: PDFPage) => {
    if (options.demonstration) {
      target.drawText(PACKET_PDF_DEMO, { x: 48, y: 40, size: 8, font, color: rgb(0.2, 0.24, 0.3) });
    }
    target.drawText(PACKET_PDF_DISCLAIMER, { x: 48, y: 28, size: 8, font, color: rgb(0.2, 0.24, 0.3) });
  };
  const ensure = (needed: number) => {
    if (y - needed >= 48) return;
    drawFooter(page);
    page = doc.addPage([612, 792]);
    y = 750;
  };
  const write = (text: string, size: number, face: PDFFont) => {
    for (const line of wrap(text, face, size, 516)) {
      ensure(size + 4);
      page.drawText(line, { x: 48, y, size, font: face, color: rgb(0.08, 0.12, 0.2) });
      y -= size + 4;
    }
  };
  const lines = packetPdfLines(view, options);
  for (const line of lines) {
    const emphasis = line === "Index" || line === "Records" || line === PACKET_PDF_DISCLAIMER || line === PACKET_PDF_DEMO || line === view.packet.title;
    write(line, emphasis ? 12 : 10, emphasis ? bold : font);
  }
  drawFooter(page);
  const bytes = await doc.save();
  return { bytes: Buffer.from(bytes), lines };
}
