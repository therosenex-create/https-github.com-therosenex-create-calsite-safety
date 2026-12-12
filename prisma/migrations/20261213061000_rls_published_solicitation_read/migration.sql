-- Contractors can read an agency's published solicitation, its addenda, and the
-- agency's name. They still cannot update those rows. Share partners can read
-- each other's organization name.

CREATE POLICY solicitations_open_read ON solicitations
  FOR SELECT
  USING (status = 'OPEN');

CREATE POLICY solicitation_addenda_open_read ON solicitation_addenda
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.id = solicitation_addenda.solicitation_id
        AND s.status = 'OPEN'
    )
  );

CREATE POLICY organizations_related_read ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.organization_id = organizations.id
        AND s.status = 'OPEN'
    )
    OR EXISTS (
      SELECT 1 FROM compliance_shares c
      WHERE (
        c.agency_org_id = current_setting('app.organization_id', true)
        AND c.contractor_org_id = organizations.id
      )
      OR (
        c.contractor_org_id = current_setting('app.organization_id', true)
        AND c.agency_org_id = organizations.id
      )
    )
  );
