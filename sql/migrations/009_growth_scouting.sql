-- Growth Scouting: two-queue workspace (Sponsor Scout + Creator Scout)
-- with party verification, campaign eligibility checks, and shortlisting.
-- Builds on 003_growth_engine.sql (growth_leads, growth_outreach).

-- Extend growth_leads with scouting-specific columns
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS domain text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS canonical_id text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS contact_channel text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS contact_reason text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS source_date date;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS do_not_contact boolean NOT NULL DEFAULT false;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS do_not_contact_reason text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS opted_in boolean NOT NULL DEFAULT false;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS opted_in_at timestamptz;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES users(id);
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS approval_reason text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS representative_name text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS representative_contact text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS indicative_budget numeric(14,2);
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS confirmed_budget numeric(14,2);
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS campaign_objective text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS campaign_timing text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS decision_maker text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS indicative_rate numeric(14,2);
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS availability text;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS stream_examples jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS language text DEFAULT 'ar';
ALTER TABLE growth_leads ADD COLUMN IF NOT EXISTS commercial_registration text;

-- Expand lead status to match scouting workflow
ALTER TABLE growth_leads DROP CONSTRAINT IF EXISTS growth_leads_status_check;
-- The status column uses a text CHECK or no check; add one:
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'growth_leads_status_check'
  ) THEN
    ALTER TABLE growth_leads ADD CONSTRAINT growth_leads_status_check
      CHECK (status IN ('discovered','ready_for_review','contacted','interested','approved','declined','do_not_contact','qualified','invited','joined','paused','rejected'));
  END IF;
END $$;

-- Unique index on canonical_id to prevent duplicates
CREATE UNIQUE INDEX IF NOT EXISTS idx_growth_leads_canonical
  ON growth_leads(canonical_id) WHERE canonical_id IS NOT NULL;

-- Domain-based dedup index for sponsors
CREATE INDEX IF NOT EXISTS idx_growth_leads_domain
  ON growth_leads(domain) WHERE domain IS NOT NULL;

-- Party verification checks
CREATE TABLE IF NOT EXISTS party_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Link to either an organization or a growth_lead
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES growth_leads(id) ON DELETE CASCADE,
  -- What is being verified
  check_type text NOT NULL CHECK (check_type IN (
    'identity','account_control','representative_authority',
    'commercial_registration','business_verification',
    'mawthooq_licence','mawthooq_applicability',
    'budget_authority'
  )),
  -- The specific account/entity the check applies to
  subject_account text,
  subject_platform text,
  -- Outcome
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified','failed','not_applicable','expired','needs_recheck')),
  evidence_summary text,
  evidence_source text,
  not_applicable_reason text,
  -- Reviewer
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  review_date date,
  -- Validity
  expires_at timestamptz,
  recheck_date date,
  -- Invalidation tracking
  invalidated_at timestamptz,
  invalidation_reason text,
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- At most one active check per type per subject
  CONSTRAINT party_verifications_target CHECK (organization_id IS NOT NULL OR lead_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_party_verif_org ON party_verifications(organization_id, check_type, status);
CREATE INDEX IF NOT EXISTS idx_party_verif_lead ON party_verifications(lead_id, check_type, status);

-- Campaign eligibility checks (the release gate)
CREATE TABLE IF NOT EXISTS campaign_eligibility_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES deals(id) ON DELETE SET NULL,
  -- What is being checked
  check_type text NOT NULL CHECK (check_type IN (
    'mawthooq_licence','product_category','platform_disclosure',
    'confirmed_budget','content_usage_rights','sponsor_verification',
    'creator_verification','representative_authority'
  )),
  -- Who/what it applies to
  target_org_id uuid REFERENCES organizations(id),
  target_lead_id uuid REFERENCES growth_leads(id),
  target_account text,
  -- Outcome
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','passed','failed','waived','expired','needs_recheck')),
  -- Evidence
  evidence_summary text,
  evidence_source text,
  -- Links to party verification if derived
  party_verification_id uuid REFERENCES party_verifications(id),
  -- Reviewer
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  -- Validity
  expires_at timestamptz,
  recheck_date date,
  -- Invalidation
  invalidated_at timestamptz,
  invalidation_reason text,
  -- Audit
  blocking boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_eligibility_campaign ON campaign_eligibility_checks(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_eligibility_deal ON campaign_eligibility_checks(deal_id, status) WHERE deal_id IS NOT NULL;

-- Shortlist entries: connects a campaign to candidate creators
CREATE TABLE IF NOT EXISTS campaign_shortlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_lead_id uuid NOT NULL REFERENCES growth_leads(id) ON DELETE CASCADE,
  -- Why shortlisted
  score integer NOT NULL DEFAULT 0,
  reasons jsonb NOT NULL DEFAULT '[]'::jsonb,
  missing_evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Status
  status text NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested','approved','contacted','accepted','declined','removed')),
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(campaign_id, creator_lead_id)
);

CREATE INDEX IF NOT EXISTS idx_shortlist_campaign ON campaign_shortlists(campaign_id, status);

-- CSV import tracking for deduplication
CREATE TABLE IF NOT EXISTS growth_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_type text NOT NULL CHECK (import_type IN ('sponsor','creator')),
  file_name text NOT NULL,
  row_count integer NOT NULL DEFAULT 0,
  created_count integer NOT NULL DEFAULT 0,
  duplicate_count integer NOT NULL DEFAULT 0,
  error_count integer NOT NULL DEFAULT 0,
  imported_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
