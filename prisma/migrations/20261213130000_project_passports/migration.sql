-- Read-only project passport. Separate from kiosk_links so signing and
-- the passport can be revoked on their own. Only the token hash is stored.

CREATE TABLE "project_passports" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "token_hash" TEXT NOT NULL,
  "revoked_at" TIMESTAMP(3),
  "created_by_user_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "project_passports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_passport_items" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "passport_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "record_id" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  CONSTRAINT "project_passport_items_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_passports_token_hash_key" ON "project_passports"("token_hash");
CREATE INDEX "project_passports_organization_id_project_id_idx" ON "project_passports"("organization_id", "project_id");
CREATE UNIQUE INDEX "project_passport_items_passport_id_kind_record_id_key" ON "project_passport_items"("passport_id", "kind", "record_id");
CREATE INDEX "project_passport_items_organization_id_idx" ON "project_passport_items"("organization_id");

ALTER TABLE "project_passports" ADD CONSTRAINT "project_passports_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "project_passports" ADD CONSTRAINT "project_passports_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "project_passport_items" ADD CONSTRAINT "project_passport_items_passport_id_fkey" FOREIGN KEY ("passport_id") REFERENCES "project_passports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "project_passports" TO calsite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "project_passport_items" TO calsite_app;

ALTER TABLE "project_passports" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_project_passports ON "project_passports";
CREATE POLICY tenant_project_passports ON "project_passports"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

DROP POLICY IF EXISTS project_passports_by_token ON "project_passports";
CREATE POLICY project_passports_by_token ON "project_passports"
  FOR SELECT
  USING (
    token_hash = current_setting('app.passport_token', true)
    AND revoked_at IS NULL
  );

ALTER TABLE "project_passport_items" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_project_passport_items ON "project_passport_items";
CREATE POLICY tenant_project_passport_items ON "project_passport_items"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

DROP POLICY IF EXISTS project_passport_items_by_token ON "project_passport_items";
CREATE POLICY project_passport_items_by_token ON "project_passport_items"
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM project_passports p
      WHERE p.id = project_passport_items.passport_id
        AND p.token_hash = current_setting('app.passport_token', true)
        AND p.revoked_at IS NULL
    )
  );
