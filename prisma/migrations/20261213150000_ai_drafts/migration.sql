-- Recommendations waiting for a person. Accepting one is the only path
-- that copies it into a company record. Nothing here calls an outside model.

CREATE TYPE "AiDraftKind" AS ENUM (
  'TOOLBOX_TALK',
  'CHECKLIST',
  'IIPP_SUGGESTION',
  'INSPECTION_SUMMARY',
  'CORRECTIVE_ACTION',
  'INCIDENT'
);

CREATE TYPE "AiDraftStatus" AS ENUM ('PENDING_REVIEW', 'ACCEPTED', 'REJECTED');

CREATE TABLE "ai_drafts" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "project_id" TEXT,
  "kind" "AiDraftKind" NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "disclaimer" TEXT NOT NULL,
  "source" JSONB NOT NULL DEFAULT '{}',
  "status" "AiDraftStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
  "accepted_record_id" TEXT,
  "created_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMP(3),
  "reviewed_by_id" TEXT,
  CONSTRAINT "ai_drafts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_drafts_organization_id_status_idx" ON "ai_drafts"("organization_id", "status");

ALTER TABLE "ai_drafts" ADD CONSTRAINT "ai_drafts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ai_drafts" ADD CONSTRAINT "ai_drafts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "ai_drafts" TO calsite_app;

ALTER TABLE "ai_drafts" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_ai_drafts ON "ai_drafts";
CREATE POLICY tenant_ai_drafts ON "ai_drafts"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
