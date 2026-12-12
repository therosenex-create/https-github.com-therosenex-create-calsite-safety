-- The previous policies queried each other and Postgres reported infinite recursion.
-- These checks run as the function owner, so they do not re-enter the policies.

CREATE FUNCTION contractor_joined(solicitation text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM solicitation_responses r
    WHERE r.solicitation_id = solicitation
      AND r.contractor_org_id = current_setting('app.organization_id', true)
  );
$$;

CREATE FUNCTION solicitation_plan_holders_visible(solicitation text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM solicitations s
    WHERE s.id = solicitation
      AND s.status = 'OPEN'
      AND (
        s.organization_id = current_setting('app.organization_id', true)
        OR EXISTS (
          SELECT 1 FROM solicitation_responses r
          WHERE r.solicitation_id = s.id
            AND r.contractor_org_id = current_setting('app.organization_id', true)
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION contractor_joined(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION solicitation_plan_holders_visible(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION contractor_joined(text) TO calsite_app;
GRANT EXECUTE ON FUNCTION solicitation_plan_holders_visible(text) TO calsite_app;

DROP POLICY IF EXISTS solicitations_respondent_read ON solicitations;
CREATE POLICY solicitations_respondent_read ON solicitations
  FOR SELECT
  USING (contractor_joined(id));

DROP POLICY IF EXISTS solicitation_addenda_respondent_read ON solicitation_addenda;
CREATE POLICY solicitation_addenda_respondent_read ON solicitation_addenda
  FOR SELECT
  USING (contractor_joined(solicitation_id));

DROP POLICY IF EXISTS organizations_respondent_read ON organizations;
CREATE POLICY organizations_respondent_read ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM solicitations s
      WHERE s.organization_id = organizations.id
        AND contractor_joined(s.id)
    )
  );

DROP POLICY IF EXISTS solicitation_responses_plan_holders ON solicitation_responses;
CREATE POLICY solicitation_responses_plan_holders ON solicitation_responses
  FOR SELECT
  USING (solicitation_plan_holders_visible(solicitation_id));
