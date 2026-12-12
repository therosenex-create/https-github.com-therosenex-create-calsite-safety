-- Plan-holder names are public on an open solicitation. Bid amounts and notes are not.
-- Drop the select policy that exposed the whole solicitation_responses row.

DROP POLICY IF EXISTS solicitation_responses_plan_holders ON solicitation_responses;

CREATE FUNCTION plan_holder_names(target text)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.name
  FROM solicitation_responses r
  JOIN organizations o ON o.id = r.contractor_org_id
  JOIN solicitations s ON s.id = r.solicitation_id
  WHERE r.solicitation_id = target
    AND r.status <> 'WITHDRAWN'
    AND (
      s.status = 'OPEN'
      OR s.organization_id = current_setting('app.organization_id', true)
      OR EXISTS (
        SELECT 1 FROM solicitation_responses mine
        WHERE mine.solicitation_id = s.id
          AND mine.contractor_org_id = current_setting('app.organization_id', true)
          AND mine.status <> 'WITHDRAWN'
      )
    )
  ORDER BY r.created_at ASC;
$$;

CREATE FUNCTION plan_holder_count(target text)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM solicitation_responses r
  JOIN solicitations s ON s.id = r.solicitation_id
  WHERE r.solicitation_id = target
    AND r.status <> 'WITHDRAWN'
    AND (
      s.status = 'OPEN'
      OR s.organization_id = current_setting('app.organization_id', true)
      OR EXISTS (
        SELECT 1 FROM solicitation_responses mine
        WHERE mine.solicitation_id = s.id
          AND mine.contractor_org_id = current_setting('app.organization_id', true)
          AND mine.status <> 'WITHDRAWN'
      )
    );
$$;

REVOKE ALL ON FUNCTION plan_holder_names(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION plan_holder_count(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plan_holder_names(text) TO calsite_app;
GRANT EXECUTE ON FUNCTION plan_holder_count(text) TO calsite_app;
