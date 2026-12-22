import { writeFileSync } from "node:fs";
import { agencies, catalogProblems, jurisdictions, requirements, sources } from "../prisma/catalog";

const problems = catalogProblems();
const lines = [
  "# Regulatory catalog review sheet",
  "",
  "Prepared for FieldBrim Stage 1. This sheet is for qualified review. It is not a production load, a legal opinion, or a certification.",
  "",
  `Agencies: ${agencies.length}. Jurisdictions: ${jurisdictions.length}. Sources: ${sources.length}. Requirements: ${requirements.length}.`,
  "",
  problems.length ? `Catalog self-check problems: ${problems.join("; ")}` : "Catalog self-check: no problems reported by `catalogProblems()`.",
  "",
  "## Requirements",
  "",
  "| Code | Citation | Title | Review status | Source | Limitations |",
  "| --- | --- | --- | --- | --- | --- |",
  ...requirements.map((row) => `| ${row.code} | ${row.citation} | ${row.title.replace(/\|/g, "/")} | ${row.reviewStatus} | ${row.sourceCode} | ${row.limitations.replace(/\|/g, "/").slice(0, 180)} |`),
  "",
  "## Sources",
  "",
  "| Code | Title | Review status | URL |",
  "| --- | --- | --- | --- |",
  ...sources.map((row) => `| ${row.code} | ${row.title.replace(/\|/g, "/")} | ${row.reviewStatus} | ${row.officialUrl} |`),
  "",
  "Load script: `scripts/load-regulatory-catalog.ts`. It refuses production and hosted database URLs.",
  "",
];

writeFileSync("docs/regulatory-catalog-review-sheet.md", lines.join("\n"));
console.log("Wrote docs/regulatory-catalog-review-sheet.md");
