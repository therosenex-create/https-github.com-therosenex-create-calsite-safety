-- Tenant isolation for the application role, and an append-only audit log.
-- The migration role remains the table owner and bypasses row-level security
-- so migrate and sign-in keep working. Company queries SET ROLE calsite_app.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'calsite_app') THEN
    CREATE ROLE calsite_app NOINHERIT;
  END IF;
END $$;

GRANT calsite_app TO CURRENT_USER;
GRANT USAGE ON SCHEMA public TO calsite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO calsite_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO calsite_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO calsite_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO calsite_app;

-- Reference catalog stays readable. The app role cannot rewrite it.
REVOKE INSERT, UPDATE, DELETE ON TABLE
  agencies,
  jurisdictions,
  regulatory_changes,
  regulatory_requirements,
  regulatory_sources,
  regulatory_versions,
  requirement_applicability_rules,
  requirement_evidence_types,
  requirement_exceptions,
  requirement_triggers
FROM calsite_app;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'audit_events',
    'bid_addenda',
    'bid_assist_runs',
    'bid_line_items',
    'bid_opportunities',
    'certified_payroll_drafts',
    'city_sources',
    'closeout_items',
    'company_requirements',
    'compliance_evidence_links',
    'compliance_tasks',
    'consent_texts',
    'contract_documents',
    'contract_drafts',
    'contract_impact_reviews',
    'corrective_actions',
    'employees',
    'evidence_packet_items',
    'evidence_packets',
    'findings',
    'heat_illness_plans',
    'iipp_programs',
    'iipp_revisions',
    'iipp_submittals',
    'incident_reports',
    'inspections',
    'kiosk_links',
    'license_checks',
    'local_rule_notes',
    'meeting_acknowledgments',
    'meeting_attendance',
    'paper_originals',
    'permit_records',
    'project_assignments',
    'project_requirements',
    'projects',
    'public_works_records',
    'regulatory_reviews',
    'safety_documents',
    'safety_meetings',
    'sign_requests',
    'signature_events',
    'signature_voids',
    'signed_record_pdfs',
    'signer_credentials',
    'solicitation_addenda',
    'solicitations',
    'subscriptions',
    'training_records',
    'wildfire_smoke_plans'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING (organization_id = current_setting(''app.organization_id'', true)) WITH CHECK (organization_id = current_setting(''app.organization_id'', true))',
      t
    );
  END LOOP;
END $$;

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_self ON organizations;
CREATE POLICY tenant_self ON organizations
  USING (id = current_setting('app.organization_id', true))
  WITH CHECK (id = current_setting('app.organization_id', true));

ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_membership ON memberships;
CREATE POLICY tenant_membership ON memberships
  USING (
    organization_id = current_setting('app.organization_id', true)
    OR user_id = current_setting('app.user_id', true)
  )
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_users ON users;
CREATE POLICY tenant_users ON users
  USING (
    id = current_setting('app.user_id', true)
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = users.id
        AND m.organization_id = current_setting('app.organization_id', true)
    )
  )
  WITH CHECK (
    id = current_setting('app.user_id', true)
    OR EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.user_id = users.id
        AND m.organization_id = current_setting('app.organization_id', true)
    )
  );

ALTER TABLE iipp_elements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_iipp_elements ON iipp_elements;
CREATE POLICY tenant_iipp_elements ON iipp_elements
  USING (
    EXISTS (
      SELECT 1 FROM iipp_programs p
      WHERE p.id = iipp_elements.program_id
        AND p.organization_id = current_setting('app.organization_id', true)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM iipp_programs p
      WHERE p.id = iipp_elements.program_id
        AND p.organization_id = current_setting('app.organization_id', true)
    )
  );

ALTER TABLE compliance_shares ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_shares ON compliance_shares;
CREATE POLICY tenant_shares ON compliance_shares
  USING (
    agency_org_id = current_setting('app.organization_id', true)
    OR contractor_org_id = current_setting('app.organization_id', true)
  )
  WITH CHECK (
    agency_org_id = current_setting('app.organization_id', true)
    OR contractor_org_id = current_setting('app.organization_id', true)
  );

ALTER TABLE solicitation_responses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_responses ON solicitation_responses;
CREATE POLICY tenant_responses ON solicitation_responses
  USING (
    contractor_org_id = current_setting('app.organization_id', true)
    OR EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.id = solicitation_responses.solicitation_id
        AND s.organization_id = current_setting('app.organization_id', true)
    )
  )
  WITH CHECK (
    contractor_org_id = current_setting('app.organization_id', true)
    OR EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.id = solicitation_responses.solicitation_id
        AND s.organization_id = current_setting('app.organization_id', true)
    )
  );

ALTER TABLE billing_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_billing_events ON billing_events;
CREATE POLICY tenant_billing_events ON billing_events
  USING (organization_id = current_setting('app.organization_id', true))
  WITH CHECK (organization_id = current_setting('app.organization_id', true));

-- Operational tables with no company column. The app role cannot read them.
-- Sign-in, throttles, and webhooks use the table owner.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['login_attempts', 'kiosk_attempts', 'rate_limit_events', 'deletion_requests', 'password_reset_tokens'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_deny ON %I', t);
    EXECUTE format('CREATE POLICY tenant_deny ON %I USING (false)', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION audit_events_no_update_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events are append-only';
END;
$$;

DROP TRIGGER IF EXISTS audit_events_no_update_delete ON audit_events;
CREATE TRIGGER audit_events_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW
  EXECUTE FUNCTION audit_events_no_update_delete();

CREATE OR REPLACE FUNCTION assert_active_share(contractor text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM compliance_shares
    WHERE contractor_org_id = contractor
      AND agency_org_id = current_setting('app.organization_id', true)
      AND status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'not_found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION assert_active_share(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION assert_active_share(text) TO calsite_app;
