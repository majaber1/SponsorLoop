CREATE TABLE IF NOT EXISTS verified_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email text NOT NULL,
  verified_at timestamptz,
  verification_token text,
  token_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, email)
);

CREATE INDEX IF NOT EXISTS idx_verified_emails_user ON verified_emails(user_id);
CREATE INDEX IF NOT EXISTS idx_verified_emails_token ON verified_emails(verification_token) WHERE verification_token IS NOT NULL;

ALTER TABLE email_outbox ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES users(id);
ALTER TABLE email_outbox ADD COLUMN IF NOT EXISTS template_key text;
ALTER TABLE email_outbox ADD COLUMN IF NOT EXISTS locale text DEFAULT 'ar';
