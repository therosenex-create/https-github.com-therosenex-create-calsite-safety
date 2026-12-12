-- Explicit category grants under an accepted share. Existing active shares
-- receive SUMMARY only. Revoke sets revoked_at. Rows are not deleted.

CREATE TYPE "ShareScope" AS ENUM (
  'SUMMARY',
  'TRAINING_STATUS',
  'INSPECTION_STATUS',
  'CORRECTIVE_STATUS',
  'MEETING_STATUS',
  'DOCUMENTS',
  'INCIDENTS',
  'INCIDENT_NARRATIVE'
);

CREATE TABLE "share_grants" (
  "id" TEXT NOT NULL,
  "compliance_share_id" TEXT NOT NULL,
  "scope" "ShareScope" NOT NULL,
  "project_id" TEXT,
  "document_id" TEXT,
  "granted_by_id" TEXT,
  "granted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revoked_at" TIMESTAMP(3),
  "revoked_by_id" TEXT,
  CONSTRAINT "share_grants_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "share_grants" ADD CONSTRAINT "share_grants_compliance_share_id_fkey" FOREIGN KEY ("compliance_share_id") REFERENCES "compliance_shares"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "share_grants_compliance_share_id_scope_idx" ON "share_grants"("compliance_share_id", "scope");

INSERT INTO "share_grants" ("id", "compliance_share_id", "scope", "granted_by_id", "granted_at")
SELECT md5(random()::text || s.id), s.id, 'SUMMARY', s.responded_by_id, CURRENT_TIMESTAMP
FROM "compliance_shares" s
WHERE s.status = 'ACTIVE';

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "share_grants" TO calsite_app;

ALTER TABLE "share_grants" ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS share_grants_parties ON "share_grants";
CREATE POLICY share_grants_parties ON "share_grants"
  USING (
    EXISTS (
      SELECT 1 FROM compliance_shares s
      WHERE s.id = share_grants.compliance_share_id
        AND (
          s.agency_org_id = current_setting('app.organization_id', true)
          OR s.contractor_org_id = current_setting('app.organization_id', true)
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM compliance_shares s
      WHERE s.id = share_grants.compliance_share_id
        AND s.contractor_org_id = current_setting('app.organization_id', true)
    )
  );

CREATE FUNCTION share_scope_granted(contractor text, needed text, project text, document text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM share_grants g
    JOIN compliance_shares s ON s.id = g.compliance_share_id
    WHERE s.agency_org_id = current_setting('app.organization_id', true)
      AND s.contractor_org_id = contractor
      AND s.status = 'ACTIVE'
      AND g.scope::text = needed
      AND g.revoked_at IS NULL
      AND (g.project_id IS NULL OR (project IS NOT NULL AND g.project_id = project))
      AND (g.document_id IS NULL OR (document IS NOT NULL AND g.document_id = document))
  );
$$;

CREATE FUNCTION shared_incidents(contractor text)
RETURNS TABLE(id text, type text, status text, occurred_at timestamp(3), project_id text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT i.id, i.type::text, i.status::text, i.occurred_at, i.project_id
  FROM incident_reports i
  WHERE i.organization_id = contractor
    AND i.status <> 'ARCHIVED'
    AND share_scope_granted(contractor, 'INCIDENTS', i.project_id, NULL);
$$;

CREATE FUNCTION shared_incident_narrative(incident text)
RETURNS TABLE(description text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT i.description
  FROM incident_reports i
  WHERE i.id = incident
    AND share_scope_granted(i.organization_id, 'INCIDENTS', i.project_id, NULL)
    AND share_scope_granted(i.organization_id, 'INCIDENT_NARRATIVE', i.project_id, NULL);
$$;

REVOKE ALL ON FUNCTION share_scope_granted(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION shared_incidents(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION shared_incident_narrative(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION share_scope_granted(text, text, text, text) TO calsite_app;
GRANT EXECUTE ON FUNCTION shared_incidents(text) TO calsite_app;
GRANT EXECUTE ON FUNCTION shared_incident_narrative(text) TO calsite_app;
