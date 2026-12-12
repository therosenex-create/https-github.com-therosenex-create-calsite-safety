-- Admin authenticator secrets. Only that person's app-role session can read the row.
-- Sign-in still uses the table owner, because there is no session yet.

CREATE TABLE admin_totp (
  user_id TEXT PRIMARY KEY,
  secret TEXT NOT NULL,
  enabled_at TIMESTAMP(3),
  recovery_hashes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE "admin_totp" ADD CONSTRAINT "admin_totp_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE admin_totp TO calsite_app;

ALTER TABLE admin_totp ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS admin_totp_self ON admin_totp;
CREATE POLICY admin_totp_self ON admin_totp
  USING (user_id = current_setting('app.user_id', true))
  WITH CHECK (user_id = current_setting('app.user_id', true));
