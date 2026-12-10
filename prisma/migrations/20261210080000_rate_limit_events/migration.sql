-- CreateTable
CREATE TABLE "rate_limit_events" (
    "id" TEXT NOT NULL,
    "bucket" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rate_limit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "rate_limit_events_bucket_key_created_at_idx" ON "rate_limit_events"("bucket", "key", "created_at");

-- CreateIndex
CREATE INDEX "rate_limit_events_created_at_idx" ON "rate_limit_events"("created_at");

-- RenameIndex (fixes drift: Postgres truncated the name created in 20261124234500_crew_sign_guards). IF EXISTS keeps it safe if another migration renamed it first.
ALTER INDEX IF EXISTS "signed_record_pdfs_organization_id_record_type_record_id_revisi" RENAME TO "signed_record_pdfs_organization_id_record_type_record_id_re_key";

