-- CreateEnum
CREATE TYPE "BidStatus" AS ENUM ('TRACKING', 'PREPARING', 'SUBMITTED', 'AWARDED', 'NOT_AWARDED', 'NO_BID');

-- CreateEnum
CREATE TYPE "BidItemKind" AS ENUM ('BASE', 'ALLOWANCE', 'ALTERNATE');

-- CreateEnum
CREATE TYPE "BidItemSource" AS ENUM ('MANUAL', 'PRICE_GUIDE', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "BidAssistKind" AS ENUM ('SUMMARY', 'SAFETY_FLAGS', 'DRAFT_ITEMS');

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "bonding_note" TEXT,
ADD COLUMN     "emr_rate" DOUBLE PRECISION,
ADD COLUMN     "emr_year" INTEGER;

-- CreateTable
CREATE TABLE "bid_opportunities" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "agency_name" TEXT NOT NULL,
    "owner_type" "OwnerType" NOT NULL DEFAULT 'PUBLIC_AGENCY',
    "bid_number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "city" TEXT,
    "county" TEXT,
    "due_at" TIMESTAMP(3) NOT NULL,
    "prebid_at" TIMESTAMP(3),
    "prebid_mandatory" BOOLEAN NOT NULL DEFAULT false,
    "prebid_attended" BOOLEAN NOT NULL DEFAULT false,
    "portal_url" TEXT,
    "engineer_estimate_cents" INTEGER,
    "bid_bond_percent" DOUBLE PRECISION,
    "dir_required" BOOLEAN NOT NULL DEFAULT true,
    "license_class_required" TEXT,
    "contingency_percent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "contingency_in_bid" BOOLEAN NOT NULL DEFAULT false,
    "status" "BidStatus" NOT NULL DEFAULT 'TRACKING',
    "scope_text" TEXT,
    "notes" TEXT,
    "project_id" TEXT,
    "submitted_at" TIMESTAMP(3),
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bid_opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_addenda" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "bid_id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "issued_on" TIMESTAMP(3) NOT NULL,
    "summary" TEXT NOT NULL,
    "affects_pricing" BOOLEAN NOT NULL DEFAULT false,
    "acknowledged_at" TIMESTAMP(3),
    "acknowledged_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bid_addenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_line_items" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "bid_id" TEXT NOT NULL,
    "item_no" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,
    "kind" "BidItemKind" NOT NULL DEFAULT 'BASE',
    "source" "BidItemSource" NOT NULL DEFAULT 'MANUAL',
    "price_guide_code" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bid_line_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_assist_runs" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "bid_id" TEXT NOT NULL,
    "kind" "BidAssistKind" NOT NULL,
    "engine" TEXT NOT NULL,
    "input_chars" INTEGER NOT NULL,
    "output" JSONB NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bid_assist_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bid_opportunities_project_id_key" ON "bid_opportunities"("project_id");

-- CreateIndex
CREATE INDEX "bid_opportunities_organization_id_due_at_idx" ON "bid_opportunities"("organization_id", "due_at");

-- CreateIndex
CREATE UNIQUE INDEX "bid_addenda_bid_id_number_key" ON "bid_addenda"("bid_id", "number");

-- CreateIndex
CREATE INDEX "bid_line_items_bid_id_sort_order_idx" ON "bid_line_items"("bid_id", "sort_order");

-- CreateIndex
CREATE INDEX "bid_assist_runs_bid_id_kind_created_at_idx" ON "bid_assist_runs"("bid_id", "kind", "created_at");

-- AddForeignKey
ALTER TABLE "bid_opportunities" ADD CONSTRAINT "bid_opportunities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_opportunities" ADD CONSTRAINT "bid_opportunities_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_addenda" ADD CONSTRAINT "bid_addenda_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_addenda" ADD CONSTRAINT "bid_addenda_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "bid_opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_line_items" ADD CONSTRAINT "bid_line_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_line_items" ADD CONSTRAINT "bid_line_items_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "bid_opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_assist_runs" ADD CONSTRAINT "bid_assist_runs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_assist_runs" ADD CONSTRAINT "bid_assist_runs_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "bid_opportunities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
