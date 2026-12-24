-- Worker acknowledgments for a training record, the current IIPP, and the
-- company code of safe practices. Rows are append-only. A second acknowledgment
-- of the same record version does not create another row.

CREATE TABLE "record_acknowledgments" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "employee_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "record_id" TEXT NOT NULL,
  "record_version" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "attestation" TEXT NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'onscreen_ack',
  "acknowledged_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "record_acknowledgments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "record_acknowledgments_organization_id_employee_id_kind_rec_key"
  ON "record_acknowledgments"("organization_id", "employee_id", "kind", "record_id", "record_version");
CREATE INDEX "record_acknowledgments_organization_id_kind_record_id_idx"
  ON "record_acknowledgments"("organization_id", "kind", "record_id");

ALTER TABLE "record_acknowledgments"
  ADD CONSTRAINT "record_acknowledgments_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "record_acknowledgments"
  ADD CONSTRAINT "record_acknowledgments_employee_id_fkey"
  FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "record_acknowledgments"
  ADD CONSTRAINT "record_acknowledgments_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "record_acknowledgments" TO calsite_app;

ALTER TABLE "record_acknowledgments" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_record_acknowledgments ON "record_acknowledgments";
CREATE POLICY tenant_record_acknowledgments ON "record_acknowledgments"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

CREATE OR REPLACE FUNCTION record_acknowledgments_no_update_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'record_acknowledgments are append-only';
END;
$$;

DROP TRIGGER IF EXISTS record_acknowledgments_no_update_delete ON "record_acknowledgments";
CREATE TRIGGER record_acknowledgments_no_update_delete
  BEFORE UPDATE OR DELETE ON "record_acknowledgments"
  FOR EACH ROW
  EXECUTE FUNCTION record_acknowledgments_no_update_delete();
