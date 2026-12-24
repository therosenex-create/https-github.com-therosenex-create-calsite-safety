import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasTranslation } from "../src/lib/i18n";

const roots = [
  "src/app/app/acknowledge",
  "src/app/app/check-in",
  "src/app/app/inspections",
  "src/app/app/incidents",
  "src/app/app/tailgates",
  "src/app/app/meetings",
  "src/app/k",
  "src/app/p",
  "src/app/go",
  "src/components/inspection-photo.tsx",
  "src/components/kiosk-frame.tsx",
  "src/app/app/projects/[id]/page.tsx",
  "src/app/sign-in/page.tsx",
  "src/app/not-found.tsx",
  "src/components/shell.tsx",
  "src/components/offline-checklist.tsx",
  "src/components/offline-incident.tsx",
  "src/components/queue-attendance.tsx",
  "src/components/field-outbox.tsx",
].filter((entry) => existsSync(path.join(process.cwd(), entry)));

function filesIn(entry: string): string[] {
  const full = path.join(process.cwd(), entry);
  if (!statSync(full).isDirectory()) return [full];
  return readdirSync(full).flatMap((name) => filesIn(path.join(entry, name)));
}

describe("worker-facing copy", () => {
  it("has an English and Spanish string for every key those screens use", () => {
    const missing: string[] = [];
    for (const file of roots.flatMap(filesIn).filter((file) => file.endsWith(".tsx") || file.endsWith(".ts"))) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(/\bt\(\s*locale\s*,\s*["'`]([^"'`$]+)["'`]/g)) {
        const key = match[1];
        if (!hasTranslation(key)) missing.push(`${path.relative(process.cwd(), file)} ${key}`);
      }
      if (source.includes("enum.check.")) {
        for (const key of ["enum.check.YES", "enum.check.NO", "enum.check.NA", "enum.check.UNANSWERED"]) {
          if (!hasTranslation(key)) missing.push(`${path.relative(process.cwd(), file)} ${key}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
