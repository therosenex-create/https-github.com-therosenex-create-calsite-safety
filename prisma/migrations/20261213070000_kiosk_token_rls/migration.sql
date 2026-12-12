-- A kiosk presents a token before the company is known. The app role can read
-- that one link, and read or insert attempt rows for that token only.
-- Company-scoped policies still cover signed-in kiosk administration.

DROP POLICY IF EXISTS kiosk_links_by_token ON kiosk_links;
CREATE POLICY kiosk_links_by_token ON kiosk_links
  FOR SELECT
  USING (token_hash = current_setting('app.kiosk_token', true) AND active = true);

DROP POLICY IF EXISTS kiosk_attempts_by_token ON kiosk_attempts;
CREATE POLICY kiosk_attempts_by_token ON kiosk_attempts
  USING (token_hash = current_setting('app.kiosk_token', true))
  WITH CHECK (token_hash = current_setting('app.kiosk_token', true));
