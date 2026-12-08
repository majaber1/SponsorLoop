-- 010: Showcase entities, enhanced matching, agent runtime, and commercial pipeline
-- Builds on existing schema (001-009)

-- ─── Showcase Entities ───
-- Demonstration entities clearly marked as non-production data

CREATE TABLE IF NOT EXISTS showcase_entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('sponsor','creator','event','podcast','exhibition','publisher')),
  name_en text NOT NULL,
  name_ar text,
  slug text UNIQUE NOT NULL,
  -- Identity
  industry text,
  description_en text,
  description_ar text,
  logo_url text,
  cover_image_url text,
  website text,
  country_code char(2) NOT NULL DEFAULT 'SA',
  city text,
  -- Commercial profile
  objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_audience jsonb NOT NULL DEFAULT '[]'::jsonb,
  budget_range_min numeric(14,2),
  budget_range_max numeric(14,2),
  currency char(3) NOT NULL DEFAULT 'SAR',
  -- Sponsorship packages (for seekers)
  packages jsonb NOT NULL DEFAULT '[]'::jsonb,
  -- Metrics (all estimated, never fabricated)
  estimated_reach bigint DEFAULT 0,
  audience_demographics jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Showcase flags
  is_demo boolean NOT NULL DEFAULT true,
  publication_approved boolean NOT NULL DEFAULT false,
  verification_status text NOT NULL DEFAULT 'demo' CHECK (verification_status IN ('demo','pending','verified')),
  -- Links to real org if entity registers
  linked_organization_id uuid REFERENCES organizations(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_showcase_type ON showcase_entities(entity_type);
CREATE INDEX IF NOT EXISTS idx_showcase_slug ON showcase_entities(slug);

-- ─── Enhanced Match Results ───
-- Extended match scoring with commercial context

CREATE TABLE IF NOT EXISTS match_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Either campaign-to-opportunity or showcase-to-showcase
  sponsor_entity_id uuid REFERENCES showcase_entities(id),
  seeker_entity_id uuid REFERENCES showcase_entities(id),
  campaign_id uuid REFERENCES campaigns(id),
  opportunity_id uuid REFERENCES opportunities(id),
  -- Scoring
  match_score integer NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  score_components jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Commercial context
  commercial_rationale text,
  audience_alignment text,
  proposed_package text,
  recommended_budget numeric(14,2),
  expected_deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_impact jsonb NOT NULL DEFAULT '{}'::jsonb,
  potential_risks jsonb NOT NULL DEFAULT '[]'::jsonb,
  next_action text,
  -- Flags
  is_estimate boolean NOT NULL DEFAULT true,
  data_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_sponsor ON match_results(sponsor_entity_id);
CREATE INDEX IF NOT EXISTS idx_match_seeker ON match_results(seeker_entity_id);

-- ─── Agent Runtime ───

CREATE TABLE IF NOT EXISTS agent_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_type text NOT NULL CHECK (agent_type IN ('scout_a','dealmaker_b','matching','maintenance')),
  job_type text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed','cancelled')),
  priority integer NOT NULL DEFAULT 5 CHECK (priority BETWEEN 1 AND 10),
  -- Execution
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  retry_count integer NOT NULL DEFAULT 0,
  max_retries integer NOT NULL DEFAULT 3,
  next_retry_at timestamptz,
  -- Idempotency
  idempotency_key text UNIQUE,
  -- Input/output
  input_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Budget tracking
  api_calls_used integer NOT NULL DEFAULT 0,
  tokens_used integer NOT NULL DEFAULT 0,
  -- Audit
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_status ON agent_jobs(status, priority DESC, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_type ON agent_jobs(agent_type, status);
CREATE INDEX IF NOT EXISTS idx_agent_jobs_retry ON agent_jobs(next_retry_at) WHERE status = 'failed' AND retry_count < max_retries;

CREATE TABLE IF NOT EXISTS agent_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_type text NOT NULL,
  schedule_name text NOT NULL,
  cron_expression text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Riyadh',
  enabled boolean NOT NULL DEFAULT true,
  -- Execution tracking
  last_run_at timestamptz,
  next_run_at timestamptz,
  last_run_status text,
  last_run_job_id uuid REFERENCES agent_jobs(id),
  -- Configuration
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  -- Safety
  max_concurrent integer NOT NULL DEFAULT 1,
  budget_limit_daily integer NOT NULL DEFAULT 100,
  api_calls_today integer NOT NULL DEFAULT 0,
  budget_reset_at timestamptz NOT NULL DEFAULT now(),
  -- Pause/resume
  paused_at timestamptz,
  paused_by uuid REFERENCES users(id),
  paused_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(agent_type, schedule_name)
);

CREATE TABLE IF NOT EXISTS agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES agent_jobs(id) ON DELETE CASCADE,
  agent_type text NOT NULL,
  run_number integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed','timeout')),
  -- Metrics
  entities_discovered integer NOT NULL DEFAULT 0,
  entities_qualified integer NOT NULL DEFAULT 0,
  entities_skipped integer NOT NULL DEFAULT 0,
  errors_encountered integer NOT NULL DEFAULT 0,
  -- Timing
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  duration_ms integer,
  -- Details
  log_entries jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_job ON agent_runs(job_id);

-- ─── Commercial Pipeline ───
-- Extended pipeline tracking beyond the existing deal stages

CREATE TABLE IF NOT EXISTS pipeline_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Source
  lead_id uuid REFERENCES growth_leads(id),
  showcase_entity_id uuid REFERENCES showcase_entities(id),
  organization_id uuid REFERENCES organizations(id),
  -- Pipeline state
  stage text NOT NULL DEFAULT 'discovered' CHECK (stage IN (
    'discovered','qualified','matched','proposal_prepared',
    'contacted','interested','negotiating','approval_pending',
    'agreement_signed','campaign_active','campaign_completed','renewal'
  )),
  -- Commercial context
  counterparty_id uuid,
  counterparty_type text CHECK (counterparty_type IN ('organization','lead','showcase')),
  match_result_id uuid REFERENCES match_results(id),
  deal_id uuid REFERENCES deals(id),
  -- Automation
  assigned_agent text,
  last_agent_action text,
  last_agent_action_at timestamptz,
  next_action text,
  next_action_at timestamptz,
  -- Follow-up
  follow_up_count integer NOT NULL DEFAULT 0,
  last_follow_up_at timestamptz,
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pipeline_stage ON pipeline_entries(stage);
CREATE INDEX IF NOT EXISTS idx_pipeline_lead ON pipeline_entries(lead_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_next ON pipeline_entries(next_action_at) WHERE next_action_at IS NOT NULL;

-- ─── Sponsor Dashboard Metrics ───
-- Pre-computed dashboard data for sponsor performance

CREATE TABLE IF NOT EXISTS sponsor_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  period_start date NOT NULL,
  period_end date NOT NULL,
  -- Financial
  total_invested numeric(14,2) NOT NULL DEFAULT 0,
  remaining_budget numeric(14,2) NOT NULL DEFAULT 0,
  attributed_revenue numeric(14,2),
  platform_fees numeric(14,2) NOT NULL DEFAULT 0,
  -- Performance
  active_campaigns integer NOT NULL DEFAULT 0,
  completed_campaigns integer NOT NULL DEFAULT 0,
  total_impressions bigint NOT NULL DEFAULT 0,
  total_reach bigint NOT NULL DEFAULT 0,
  total_engagement bigint NOT NULL DEFAULT 0,
  total_clicks bigint NOT NULL DEFAULT 0,
  total_leads integer NOT NULL DEFAULT 0,
  total_conversions integer NOT NULL DEFAULT 0,
  -- Computed (only when sufficient data exists)
  roas numeric(8,4),
  cpa numeric(14,2),
  cpl numeric(14,2),
  avg_ctr numeric(8,4),
  -- Source tracking
  data_sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  computed_at timestamptz NOT NULL DEFAULT now(),
  is_estimate boolean NOT NULL DEFAULT true,
  UNIQUE(organization_id, period_start, period_end)
);

-- ─── Creator/Opportunity Owner Packages ───

CREATE TABLE IF NOT EXISTS sponsorship_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  opportunity_id uuid REFERENCES opportunities(id) ON DELETE CASCADE,
  -- Package details
  name_en text NOT NULL,
  name_ar text,
  description_en text,
  description_ar text,
  price numeric(14,2) NOT NULL CHECK (price >= 0),
  currency char(3) NOT NULL DEFAULT 'SAR',
  -- Availability
  available boolean NOT NULL DEFAULT true,
  quantity_total integer,
  quantity_sold integer NOT NULL DEFAULT 0,
  -- Details
  deliverables jsonb NOT NULL DEFAULT '[]'::jsonb,
  estimated_reach bigint DEFAULT 0,
  campaign_duration_days integer,
  category text,
  exclusivity_conditions text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_packages_org ON sponsorship_packages(owner_organization_id);
CREATE INDEX IF NOT EXISTS idx_packages_opp ON sponsorship_packages(opportunity_id);
