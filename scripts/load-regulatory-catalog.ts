/**
 * Catalog-only regulatory load. Idempotent. Does not create companies, users,
 * projects, or any other customer row.
 *
 * Stage 1 prepares this script. Do not run it against production.
 *
 * Local rehearsal:
 *   DATABASE_URL=postgresql://calsite:calsite@127.0.0.1:5432/calsite npx tsx scripts/load-regulatory-catalog.ts
 */
import { PrismaClient } from "@prisma/client";
import { catalogProblems, requirements, sources } from "../prisma/catalog";
import { loadRegulatoryCatalog } from "../prisma/load-catalog";

function refuseProduction(url: string) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to load the regulatory catalog while NODE_ENV is production.");
  }
  if (process.env.ALLOW_PRODUCTION_CATALOG_LOAD === "true") {
    throw new Error("Production catalog load is out of scope for this script in Stage 1.");
  }
  if (/neon\.tech|fieldbrim\.com|calsite-safety|late-sun-45003052/i.test(url)) {
    throw new Error("Refusing to load the catalog against a hosted or production database URL.");
  }
}

async function counts(prisma: PrismaClient) {
  const [agencies, sourcesCount, requirementsCount, organizations, users, projects] = await Promise.all([
    prisma.agency.count(),
    prisma.regulatorySource.count(),
    prisma.regulatoryRequirement.count(),
    prisma.organization.count(),
    prisma.user.count(),
    prisma.project.count(),
  ]);
  return { agencies, sources: sourcesCount, requirements: requirementsCount, organizations, users, projects };
}

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url) throw new Error("Set DATABASE_URL to a local database before running this script.");
  refuseProduction(url);
  const problems = catalogProblems();
  if (problems.length) throw new Error(`Catalog problems:\n${problems.join("\n")}`);

  const prisma = new PrismaClient();
  try {
    const before = await counts(prisma);
    const loaded = await loadRegulatoryCatalog(prisma);
    const after = await counts(prisma);
    if (after.organizations !== before.organizations || after.users !== before.users || after.projects !== before.projects) {
      throw new Error("Catalog load changed a customer table. Stopping.");
    }
    console.log(
      JSON.stringify(
        {
          loaded,
          catalogSourcesInCode: sources.length,
          catalogRequirementsInCode: requirements.length,
          before,
          after,
          note: "Catalog tables only. Review sheet: docs/regulatory-catalog-review-sheet.md. Not a production load.",
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
