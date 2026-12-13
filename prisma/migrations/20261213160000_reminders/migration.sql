-- In-app reminders for expiring training, expiring files, and overdue
-- corrective actions. A second pass in the same window does not add a row.
-- expires_on is nullable, so existing files do not start expiring.

ALTER TABLE "safety_documents" ADD COLUMN "expires_on" TIMESTAMP(3);

CREATE TABLE "notification_rules" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "rule" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "notification_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_deliveries" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "rule" TEXT NOT NULL,
  "entity_id" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "window_start" TIMESTAMP(3) NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_deliveries_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notification_rules_organization_id_rule_channel_key" ON "notification_rules"("organization_id", "rule", "channel");
CREATE UNIQUE INDEX "notification_deliveries_organization_id_rule_entity_id_channel_window_start_key" ON "notification_deliveries"("organization_id", "rule", "entity_id", "channel", "window_start");
CREATE INDEX "notification_deliveries_organization_id_created_at_idx" ON "notification_deliveries"("organization_id", "created_at");

ALTER TABLE "notification_rules" ADD CONSTRAINT "notification_rules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "notification_deliveries" ADD CONSTRAINT "notification_deliveries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "notification_rules" TO calsite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "notification_deliveries" TO calsite_app;

ALTER TABLE "notification_rules" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_notification_rules ON "notification_rules";
CREATE POLICY tenant_notification_rules ON "notification_rules"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

ALTER TABLE "notification_deliveries" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_notification_deliveries ON "notification_deliveries";
CREATE POLICY tenant_notification_deliveries ON "notification_deliveries"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
