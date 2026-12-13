-- Frozen evidence-packet PDF bytes. Separate from signed_record_pdfs so a
-- packet export is not treated as a signature record. Company-scoped.

CREATE TABLE "evidence_packet_pdfs" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "packet_id" TEXT NOT NULL,
  "file_name" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  "sha256" TEXT NOT NULL,
  "byte_size" INTEGER NOT NULL,
  "created_by_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "evidence_packet_pdfs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "evidence_packet_pdfs_organization_id_packet_id_idx" ON "evidence_packet_pdfs"("organization_id", "packet_id");

ALTER TABLE "evidence_packet_pdfs" ADD CONSTRAINT "evidence_packet_pdfs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "evidence_packet_pdfs" ADD CONSTRAINT "evidence_packet_pdfs_packet_id_fkey" FOREIGN KEY ("packet_id") REFERENCES "evidence_packets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "evidence_packet_pdfs" TO calsite_app;

ALTER TABLE "evidence_packet_pdfs" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_evidence_packet_pdfs ON "evidence_packet_pdfs";
CREATE POLICY tenant_evidence_packet_pdfs ON "evidence_packet_pdfs"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
