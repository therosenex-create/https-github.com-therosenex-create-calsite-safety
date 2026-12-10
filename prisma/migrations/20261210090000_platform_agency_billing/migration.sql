-- CreateEnum
CREATE TYPE "OrgKind" AS ENUM ('CONTRACTOR', 'AGENCY');

-- CreateEnum
CREATE TYPE "PlanKey" AS ENUM ('CONTRACTOR_STARTER', 'CONTRACTOR_PRO', 'CONTRACTOR_ENTERPRISE', 'AGENCY_STANDARD', 'AGENCY_ENTERPRISE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('TRIALING', 'ACTIVE', 'PAST_DUE', 'INCOMPLETE', 'UNPAID', 'CANCELED');

-- CreateEnum
CREATE TYPE "BillingInterval" AS ENUM ('MONTH', 'YEAR');

-- CreateEnum
CREATE TYPE "SolicitationStatus" AS ENUM ('DRAFT', 'OPEN', 'CLOSED', 'AWARDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ResponseStatus" AS ENUM ('PLAN_HOLDER', 'SUBMITTED', 'WITHDRAWN', 'AWARDED', 'NOT_AWARDED');

-- CreateEnum
CREATE TYPE "ShareStatus" AS ENUM ('PENDING', 'ACTIVE', 'DECLINED', 'REVOKED');

-- AlterTable
ALTER TABLE "bid_opportunities" ADD COLUMN     "solicitation_id" TEXT;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "agency_type" "OwnerType",
ADD COLUMN     "kind" "OrgKind" NOT NULL DEFAULT 'CONTRACTOR';

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "plan" "PlanKey" NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'TRIALING',
    "interval" "BillingInterval" NOT NULL DEFAULT 'MONTH',
    "stripe_customer_id" TEXT,
    "stripe_subscription_id" TEXT,
    "stripe_price_id" TEXT,
    "trial_ends_at" TIMESTAMP(3),
    "current_period_end" TIMESTAMP(3),
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "last_event_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_events" (
    "id" TEXT NOT NULL,
    "stripe_event_id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "organization_id" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMP(3),
    "outcome" TEXT,

    CONSTRAINT "billing_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT,
    "description" TEXT NOT NULL,
    "city" TEXT,
    "county" TEXT,
    "status" "SolicitationStatus" NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMP(3),
    "due_at" TIMESTAMP(3) NOT NULL,
    "prebid_at" TIMESTAMP(3),
    "prebid_mandatory" BOOLEAN NOT NULL DEFAULT false,
    "prebid_location" TEXT,
    "engineer_estimate_cents" INTEGER,
    "bid_bond_percent" DOUBLE PRECISION,
    "license_class_required" TEXT,
    "dir_required" BOOLEAN NOT NULL DEFAULT true,
    "require_iipp" BOOLEAN NOT NULL DEFAULT true,
    "max_emr" DOUBLE PRECISION,
    "safety_requirements" TEXT,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "awarded_at" TIMESTAMP(3),
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitation_addenda" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "solicitation_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "issued_on" TIMESTAMP(3) NOT NULL,
    "summary" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solicitation_addenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "solicitation_responses" (
    "id" TEXT NOT NULL,
    "solicitation_id" TEXT NOT NULL,
    "contractor_org_id" TEXT NOT NULL,
    "status" "ResponseStatus" NOT NULL DEFAULT 'PLAN_HOLDER',
    "bid_total_cents" INTEGER,
    "addenda_acknowledged" INTEGER NOT NULL DEFAULT 0,
    "submitted_at" TIMESTAMP(3),
    "note" TEXT,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "solicitation_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compliance_shares" (
    "id" TEXT NOT NULL,
    "agency_org_id" TEXT NOT NULL,
    "contractor_org_id" TEXT NOT NULL,
    "status" "ShareStatus" NOT NULL DEFAULT 'PENDING',
    "solicitation_id" TEXT,
    "note" TEXT,
    "requested_by_id" TEXT NOT NULL,
    "requested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responded_by_id" TEXT,
    "responded_at" TIMESTAMP(3),

    CONSTRAINT "compliance_shares_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_organization_id_key" ON "subscriptions"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripe_customer_id_key" ON "subscriptions"("stripe_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_stripe_subscription_id_key" ON "subscriptions"("stripe_subscription_id");

-- CreateIndex
CREATE UNIQUE INDEX "billing_events_stripe_event_id_key" ON "billing_events"("stripe_event_id");

-- CreateIndex
CREATE INDEX "billing_events_organization_id_received_at_idx" ON "billing_events"("organization_id", "received_at");

-- CreateIndex
CREATE INDEX "solicitations_status_due_at_idx" ON "solicitations"("status", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "solicitations_organization_id_number_key" ON "solicitations"("organization_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "solicitation_addenda_solicitation_id_number_key" ON "solicitation_addenda"("solicitation_id", "number");

-- CreateIndex
CREATE INDEX "solicitation_responses_contractor_org_id_idx" ON "solicitation_responses"("contractor_org_id");

-- CreateIndex
CREATE UNIQUE INDEX "solicitation_responses_solicitation_id_contractor_org_id_key" ON "solicitation_responses"("solicitation_id", "contractor_org_id");

-- CreateIndex
CREATE INDEX "compliance_shares_contractor_org_id_status_idx" ON "compliance_shares"("contractor_org_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_shares_agency_org_id_contractor_org_id_key" ON "compliance_shares"("agency_org_id", "contractor_org_id");

-- CreateIndex
CREATE UNIQUE INDEX "bid_opportunities_organization_id_solicitation_id_key" ON "bid_opportunities"("organization_id", "solicitation_id");

-- CreateIndex
CREATE INDEX "organizations_kind_idx" ON "organizations"("kind");

-- AddForeignKey
ALTER TABLE "bid_opportunities" ADD CONSTRAINT "bid_opportunities_solicitation_id_fkey" FOREIGN KEY ("solicitation_id") REFERENCES "solicitations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitations" ADD CONSTRAINT "solicitations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitation_addenda" ADD CONSTRAINT "solicitation_addenda_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitation_addenda" ADD CONSTRAINT "solicitation_addenda_solicitation_id_fkey" FOREIGN KEY ("solicitation_id") REFERENCES "solicitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitation_responses" ADD CONSTRAINT "solicitation_responses_solicitation_id_fkey" FOREIGN KEY ("solicitation_id") REFERENCES "solicitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solicitation_responses" ADD CONSTRAINT "solicitation_responses_contractor_org_id_fkey" FOREIGN KEY ("contractor_org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_shares" ADD CONSTRAINT "compliance_shares_agency_org_id_fkey" FOREIGN KEY ("agency_org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_shares" ADD CONSTRAINT "compliance_shares_contractor_org_id_fkey" FOREIGN KEY ("contractor_org_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compliance_shares" ADD CONSTRAINT "compliance_shares_solicitation_id_fkey" FOREIGN KEY ("solicitation_id") REFERENCES "solicitations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX IF EXISTS "signed_record_pdfs_organization_id_record_type_record_id_revisi" RENAME TO "signed_record_pdfs_organization_id_record_type_record_id_re_key";


-- Backfill: every company that existed before billing gets a 30-day Contractor
-- Pro trial so nobody loses write access on deploy. Records are never deleted
-- by billing state; a lapsed plan only switches the workspace to read-only.
INSERT INTO "subscriptions" ("id", "organization_id", "plan", "status", "interval", "trial_ends_at", "created_at", "updated_at")
SELECT 'sub_' || md5(o."id" || clock_timestamp()::text), o."id", 'CONTRACTOR_PRO', 'TRIALING', 'MONTH', NOW() + INTERVAL '30 days', NOW(), NOW()
FROM "organizations" o
WHERE NOT EXISTS (SELECT 1 FROM "subscriptions" s WHERE s."organization_id" = o."id");
