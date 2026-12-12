-- An agency can read the organization row of a contractor that responded to
-- one of its solicitations. Project, incident, and file policies are unchanged.

CREATE POLICY organizations_bidder_read ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM solicitation_responses r
      JOIN solicitations s ON s.id = r.solicitation_id
      WHERE r.contractor_org_id = organizations.id
        AND s.organization_id = current_setting('app.organization_id', true)
    )
  );
