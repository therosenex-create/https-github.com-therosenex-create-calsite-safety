-- Configurable regulatory packs. California is the first verified pack.
-- Existing companies, projects, IIPP citations, and catalog rows keep California behavior.
-- New companies start with no pack until a jurisdiction is chosen.

ALTER TABLE "jurisdictions" ADD COLUMN "pack_code" TEXT;
ALTER TABLE "jurisdictions" ADD COLUMN "pack_status" TEXT NOT NULL DEFAULT 'NOT_CONFIGURED';

ALTER TABLE "regulatory_requirements" ADD COLUMN "pack_code" TEXT;

ALTER TABLE "organizations" ADD COLUMN "regulatory_pack_code" TEXT;

ALTER TABLE "projects" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'America/Los_Angeles';
ALTER TABLE "projects" ADD COLUMN "regulatory_pack_code" TEXT;

ALTER TABLE "iipp_programs" ADD COLUMN "pack_code" TEXT;

UPDATE "jurisdictions"
SET "pack_code" = 'CA', "pack_status" = 'CONFIGURED'
WHERE "code" = 'CA';

UPDATE "regulatory_requirements" AS requirement
SET "pack_code" = jurisdiction."pack_code"
FROM "regulatory_sources" AS source
JOIN "jurisdictions" AS jurisdiction ON jurisdiction."id" = source."jurisdiction_id"
WHERE requirement."source_id" = source."id"
  AND jurisdiction."pack_code" IS NOT NULL;

UPDATE "organizations"
SET "regulatory_pack_code" = 'CA'
WHERE "kind" = 'CONTRACTOR';

UPDATE "projects"
SET "regulatory_pack_code" = 'CA'
WHERE "regulatory_pack_code" IS NULL;

UPDATE "iipp_programs"
SET "pack_code" = 'CA'
WHERE "pack_code" IS NULL;

CREATE INDEX "regulatory_requirements_pack_code_idx" ON "regulatory_requirements"("pack_code");
CREATE INDEX "projects_organization_id_timezone_idx" ON "projects"("organization_id", "timezone");
