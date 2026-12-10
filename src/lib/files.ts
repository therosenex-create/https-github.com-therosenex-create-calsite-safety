import { AppError } from "./errors";
import { getBlobStore } from "./storage";

export const MAX_FILE_BYTES = 8 * 1024 * 1024;

const ALLOWED: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "text/plain": "txt",
};

/** True when the leading bytes match the declared type. The browser-sent type alone is caller-controlled. */
export function contentMatchesType(mimeType: string, bytes: Uint8Array) {
  const head = (start: number, end: number) => Buffer.from(bytes.subarray(start, end)).toString("latin1");
  switch (mimeType) {
    case "application/pdf":
      return head(0, 5) === "%PDF-";
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png":
      return head(0, 8) === "\x89PNG\r\n\x1a\n";
    case "image/webp":
      return head(0, 4) === "RIFF" && head(8, 12) === "WEBP";
    case "text/plain": {
      // Plain text: no NUL bytes and no markup opener in the first 1 KB.
      const sample = bytes.subarray(0, 1024);
      if (sample.includes(0)) return false;
      return !/^\s*<(?:!doctype|html|script|svg|\?xml)/i.test(Buffer.from(sample).toString("utf8"));
    }
    default:
      return false;
  }
}

export function assertAllowedFile(mimeType: string, byteLength: number, bytes?: Uint8Array) {
  if (!ALLOWED[mimeType]) {
    throw new AppError("file_type");
  }
  if (byteLength > getBlobStore().limit) {
    throw new AppError("file_too_large");
  }
  if (bytes && !contentMatchesType(mimeType, bytes)) {
    throw new AppError("file_type");
  }
}

export function safeFileName(name: string, mimeType: string) {
  const extension = ALLOWED[mimeType] ?? "bin";
  const base = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const stem = base.replace(/\.[A-Za-z0-9]+$/, "") || "document";
  return `${stem}.${extension}`;
}
