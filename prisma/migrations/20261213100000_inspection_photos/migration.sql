-- Attach inspection photos to the existing document table. The file bytes
-- stay in the company document store. Deleting an inspection keeps the file
-- as a company document and clears the link.

ALTER TABLE "safety_documents" ADD COLUMN "inspection_id" TEXT;

CREATE INDEX "safety_documents_inspection_id_idx" ON "safety_documents"("inspection_id");

ALTER TABLE "safety_documents" ADD CONSTRAINT "safety_documents_inspection_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "inspections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
