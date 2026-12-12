-- Sole-member workspace closure, and the public deletion-request log.
-- Does not rewrite existing rows. Apply with `npx prisma migrate deploy` before this release serves traffic.

ALTER TABLE "organizations" ADD COLUMN "closed_at" TIMESTAMP(3);

CREATE TABLE "deletion_requests" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "message" TEXT,
    "ip_hash" TEXT NOT NULL,
    "mailed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deletion_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "deletion_requests_email_created_at_idx" ON "deletion_requests"("email", "created_at");
