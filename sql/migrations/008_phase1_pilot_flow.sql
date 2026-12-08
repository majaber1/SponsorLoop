-- Phase 1: Simplified 5-state pilot deal flow
-- States: offer → accepted → awaiting_stream → awaiting_evidence_approval → completed
-- Plus: disputed, cancelled

-- Add new pilot-specific columns to deals
ALTER TABLE deals ADD COLUMN IF NOT EXISTS deal_type text NOT NULL DEFAULT 'standard' CHECK (deal_type IN ('standard','pilot'));
ALTER TABLE deals ADD COLUMN IF NOT EXISTS payout_amount numeric(14,2);
ALTER TABLE deals ADD COLUMN IF NOT EXISTS stream_scheduled_at timestamptz;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS stream_timezone text DEFAULT 'Asia/Riyadh';
ALTER TABLE deals ADD COLUMN IF NOT EXISTS deliverables jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS disclosure_instructions text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS mention_script text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS recording_url text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS recording_timestamps text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS correction_reason text;
ALTER TABLE deals ADD COLUMN IF NOT EXISTS completed_at timestamptz;

-- Update stage check to include pilot states
ALTER TABLE deals DROP CONSTRAINT IF EXISTS deals_stage_check;
ALTER TABLE deals ADD CONSTRAINT deals_stage_check CHECK (
  stage IN (
    'inquiry','offer_submitted','rights_holder_review','negotiation',
    'internal_approval','contract_draft','seller_approved','buyer_approved',
    'signature_pending','signed','funding_pending','funded',
    'activation_planning','creative_review','live','evidence_submitted',
    'milestone_approved','settlement_pending','settled','performance_reporting',
    'completed',
    'offer','accepted','awaiting_stream','awaiting_evidence_approval',
    'disputed','cancelled'
  )
) NOT VALID;
ALTER TABLE deals VALIDATE CONSTRAINT deals_stage_check;

-- Campaigns: add pilot-specific fields
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS campaign_type text NOT NULL DEFAULT 'standard' CHECK (campaign_type IN ('standard','pilot'));
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','invite_only'));
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS max_slots integer NOT NULL DEFAULT 1;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS payout_amount numeric(14,2);
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS stream_date timestamptz;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS stream_timezone text DEFAULT 'Asia/Riyadh';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS deliverables jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS disclosure_instructions text;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS mention_script text;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS language text DEFAULT 'ar';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS eligible_categories jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Campaign invitations for invite-only campaigns
CREATE TABLE IF NOT EXISTS campaign_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  creator_email text,
  invite_token text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','viewed','applied','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days')
);
CREATE INDEX IF NOT EXISTS idx_invite_token ON campaign_invitations(invite_token);
CREATE INDEX IF NOT EXISTS idx_invite_campaign ON campaign_invitations(campaign_id, status);

-- Creator applications for campaigns
CREATE TABLE IF NOT EXISTS campaign_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_org_id uuid NOT NULL REFERENCES organizations(id),
  creator_user_id uuid NOT NULL REFERENCES users(id),
  channel_link text NOT NULL,
  proposed_stream_time timestamptz,
  note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(campaign_id, creator_org_id)
);
CREATE INDEX IF NOT EXISTS idx_application_campaign ON campaign_applications(campaign_id, status);
