-- CreateEnum
CREATE TYPE "PasswordResetOrigin" AS ENUM ('SELF_SERVICE', 'ADMIN_LINK');

-- AlterTable
ALTER TABLE "incident_reports" ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "location_accuracy_m" INTEGER,
ADD COLUMN     "longitude" DECIMAL(9,6);

-- AlterTable
ALTER TABLE "inspections" ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "location_accuracy_m" INTEGER,
ADD COLUMN     "longitude" DECIMAL(9,6);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "origin" "PasswordResetOrigin" NOT NULL,
    "created_by_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_created_at_idx" ON "password_reset_tokens"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
