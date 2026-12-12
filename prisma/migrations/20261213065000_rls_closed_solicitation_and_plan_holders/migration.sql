-- A contractor who already responded can keep reading that solicitation after it
-- closes, including the agency name and addenda. Plan-holder rows on an open
-- solicitation are visible to the agency and to companies that joined it.
-- Bid amounts stay in the row; the service still hides them until the due time.

CREATE POLICY solicitations_respondent_read ON solicitations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitation_responses r
      WHERE r.solicitation_id = solicitations.id
        AND r.contractor_org_id = current_setting('app.organization_id', true)
    )
  );

CREATE POLICY solicitation_addenda_respondent_read ON solicitation_addenda
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitation_responses r
      WHERE r.solicitation_id = solicitation_addenda.solicitation_id
        AND r.contractor_org_id = current_setting('app.organization_id', true)
    )
  );

CREATE POLICY organizations_respondent_read ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM solicitation_responses r
      JOIN solicitations s ON s.id = r.solicitation_id
      WHERE r.contractor_org_id = current_setting('app.organization_id', true)
        AND s.organization_id = organizations.id
    )
  );

CREATE POLICY solicitation_responses_plan_holders ON solicitation_responses
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.id = solicitation_responses.solicitation_id
        AND s.status = 'OPEN'
        AND (
          s.organization_id = current_setting('app.organization_id', true)
          OR EXISTS (
            SELECT 1 FROM solicitation_responses mine
            WHERE mine.solicitation_id = s.id
              AND mine.contractor_org_id = current_setting('app.organization_id', true)
          )
        )
    )
  );
