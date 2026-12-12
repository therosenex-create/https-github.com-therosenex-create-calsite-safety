-- Idempotency receipts for the on-phone field queue.
-- Replaying the same client id does not create a second record.
-- The app role can see only its own company's receipts.

CREATE TABLE "field_sync_receipts" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "result_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "field_sync_receipts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "field_sync_receipts_organization_id_idx" ON "field_sync_receipts"("organization_id");

ALTER TABLE "field_sync_receipts" ADD CONSTRAINT "field_sync_receipts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE field_sync_receipts TO calsite_app;

ALTER TABLE field_sync_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON field_sync_receipts;
CREATE POLICY tenant_isolation ON field_sync_receipts
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
