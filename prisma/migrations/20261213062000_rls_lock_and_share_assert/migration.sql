-- Prisma cannot read a void result, and contractors cannot SELECT FOR UPDATE
-- a solicitation they do not own. The lock function checks visibility, then locks.

DROP FUNCTION IF EXISTS assert_active_share(text);

CREATE FUNCTION assert_active_share(contractor text)
RETURNS boolean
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
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION assert_active_share(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION assert_active_share(text) TO calsite_app;

CREATE FUNCTION lock_solicitation(target text)
RETURNS TABLE(status text, due_at timestamp(3))
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT s.status::text, s.due_at
  FROM solicitations s
  WHERE s.id = target
    AND (
      s.organization_id = current_setting('app.organization_id', true)
      OR s.status = 'OPEN'
    )
  FOR UPDATE;
END;
$$;

REVOKE ALL ON FUNCTION lock_solicitation(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION lock_solicitation(text) TO calsite_app;
