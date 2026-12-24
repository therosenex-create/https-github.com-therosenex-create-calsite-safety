-- Jobsite arrival records for signed-in workers. One open check-in per worker.
-- Location columns stay empty unless the worker uses the existing optional GPS control.

CREATE TABLE "jobsite_arrivals" (
  "id" TEXT NOT NULL,
  "organization_id" TEXT NOT NULL,
  "employee_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "project_id" TEXT NOT NULL,
  "checked_in_at" TIMESTAMP(3) NOT NULL,
  "checked_out_at" TIMESTAMP(3),
  "check_in_latitude" DECIMAL(9,6),
  "check_in_longitude" DECIMAL(9,6),
  "check_in_accuracy_m" INTEGER,
  "check_out_latitude" DECIMAL(9,6),
  "check_out_longitude" DECIMAL(9,6),
  "check_out_accuracy_m" INTEGER,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "jobsite_arrivals_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "jobsite_arrivals_organization_id_checked_out_at_idx"
  ON "jobsite_arrivals"("organization_id", "checked_out_at");
CREATE INDEX "jobsite_arrivals_organization_id_employee_id_checked_in_at_idx"
  ON "jobsite_arrivals"("organization_id", "employee_id", "checked_in_at");
CREATE UNIQUE INDEX "jobsite_arrivals_one_open_per_employee"
  ON "jobsite_arrivals"("organization_id", "employee_id")
  WHERE "checked_out_at" IS NULL;

ALTER TABLE "jobsite_arrivals"
  ADD CONSTRAINT "jobsite_arrivals_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jobsite_arrivals"
  ADD CONSTRAINT "jobsite_arrivals_employee_id_fkey"
  FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jobsite_arrivals"
  ADD CONSTRAINT "jobsite_arrivals_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "jobsite_arrivals"
  ADD CONSTRAINT "jobsite_arrivals_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "jobsite_arrivals" TO calsite_app;

ALTER TABLE "jobsite_arrivals" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_jobsite_arrivals ON "jobsite_arrivals";
CREATE POLICY tenant_jobsite_arrivals ON "jobsite_arrivals"
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));
