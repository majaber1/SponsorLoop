-- 012: Commercial licences — gate for non-pilot campaign activation
-- A sponsor org needs an active, non-expired licence matching the campaign's
-- channel before activating a commercial (non-pilot) campaign.

CREATE TABLE IF NOT EXISTS commercial_licences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN (
    'youtube','twitch','tiktok','instagram','twitter','snapchat','podcast','other'
  )),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked','expired')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commercial_licences_org ON commercial_licences(organization_id);
CREATE INDEX IF NOT EXISTS idx_commercial_licences_lookup
  ON commercial_licences(organization_id, channel, status)
  WHERE status = 'active';
