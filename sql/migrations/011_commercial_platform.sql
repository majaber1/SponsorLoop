-- 011: Commercial platform — consent, communication, portfolios, agreements,
--      creative approval, evidence, disputes, payments, orchestrator, prospect CRM
-- Builds on existing schema (001-010)

-- ─── Expand agent_type to include assurance_c and orchestrator ───

ALTER TABLE agent_jobs DROP CONSTRAINT IF EXISTS agent_jobs_agent_type_check;
ALTER TABLE agent_jobs ADD CONSTRAINT agent_jobs_agent_type_check
  CHECK (agent_type IN ('scout_a','dealmaker_b','assurance_c','matching','maintenance','orchestrator'));

-- ─── 1. Consent Records ───

CREATE TABLE IF NOT EXISTS consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  consent_type text NOT NULL CHECK (consent_type IN (
    'terms_of_service','privacy_notice','marketing','email','whatsapp',
    'profile_publication','brand_usage','logo_usage','campaign_participation','contract_acceptance'
  )),
  consent_scope text,
  granted boolean NOT NULL DEFAULT false,
  granted_at timestamptz,
  withdrawn_at timestamptz,
  policy_version text,
  verification_method text,
  ip_address text,
  user_agent text,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_consent_org ON consent_records(organization_id);
CREATE INDEX IF NOT EXISTS idx_consent_user ON consent_records(user_id);
CREATE INDEX IF NOT EXISTS idx_consent_type ON consent_records(consent_type, granted);

-- ─── 2. Publication Approvals ───

CREATE TABLE IF NOT EXISTS publication_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type text NOT NULL,
  approved_profile_version jsonb,
  approved_assets jsonb NOT NULL DEFAULT '[]'::jsonb,
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pub_approvals_org ON publication_approvals(organization_id);

-- ─── 3. Corporate Verifications ───

CREATE TABLE IF NOT EXISTS corporate_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  verification_type text NOT NULL CHECK (verification_type IN (
    'email','business_email','cr_document','authorized_rep','manual'
  )),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending','verified','rejected','expired'
  )),
  evidence_url text,
  reviewer_id uuid REFERENCES users(id),
  reviewed_at timestamptz,
  notes text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_corp_verify_org ON corporate_verifications(organization_id);
CREATE INDEX IF NOT EXISTS idx_corp_verify_status ON corporate_verifications(status);

-- ─── 4. Communication Messages ───

CREATE TABLE IF NOT EXISTS communication_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('email','whatsapp','sms','in_app','website_form')),
  direction text NOT NULL CHECK (direction IN ('outbound','inbound')),
  recipient_id uuid,
  recipient_type text CHECK (recipient_type IN ('organization','user','lead','prospect')),
  recipient_address text,
  sender_identity text NOT NULL DEFAULT 'SponsorLoop',
  subject text,
  body text,
  template_id text,
  -- Consent tracking
  consent_ref uuid REFERENCES consent_records(id),
  lawful_basis text,
  -- Delivery
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','queued','approved','sent','delivered','failed','bounced','blocked'
  )),
  sent_at timestamptz,
  delivered_at timestamptz,
  external_message_id text,
  -- Response
  response_received boolean NOT NULL DEFAULT false,
  response_summary text,
  -- Controls
  approval_ref text,
  rate_limit_key text,
  duplicate_check_key text UNIQUE,
  -- Audit
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comm_recipient ON communication_messages(recipient_id, recipient_type);
CREATE INDEX IF NOT EXISTS idx_comm_status ON communication_messages(status);
CREATE INDEX IF NOT EXISTS idx_comm_channel ON communication_messages(channel, direction);
CREATE INDEX IF NOT EXISTS idx_comm_created ON communication_messages(created_at);

-- ─── 5. Do Not Contact ───

CREATE TABLE IF NOT EXISTS do_not_contact (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  channel text NOT NULL,
  reason text,
  blocked_at timestamptz NOT NULL DEFAULT now(),
  blocked_by text
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_dnc_unique ON do_not_contact(entity_type, entity_id, channel);

-- ─── 6. Invitation Links ───

CREATE TABLE IF NOT EXISTS invitation_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text UNIQUE NOT NULL,
  target_type text NOT NULL CHECK (target_type IN ('sponsor','creator','prospect')),
  target_entity_id uuid,
  proposal_data jsonb,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  used_at timestamptz,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invite_token ON invitation_links(token);
CREATE INDEX IF NOT EXISTS idx_invite_expires ON invitation_links(expires_at) WHERE revoked_at IS NULL AND used_at IS NULL;

-- ─── 7. Sponsorship Portfolios ───

CREATE TABLE IF NOT EXISTS sponsorship_portfolios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name_en text NOT NULL,
  name_ar text,
  total_budget numeric(14,2) NOT NULL,
  currency char(3) NOT NULL DEFAULT 'SAR',
  start_date date,
  end_date date,
  duration_type text CHECK (duration_type IN (
    'one_time','monthly','quarterly','semi_annual','annual'
  )),
  desired_opportunities integer,
  preferred_industries jsonb NOT NULL DEFAULT '[]'::jsonb,
  preferred_platforms jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_audience jsonb NOT NULL DEFAULT '[]'::jsonb,
  geographic_preferences jsonb NOT NULL DEFAULT '[]'::jsonb,
  objectives jsonb NOT NULL DEFAULT '[]'::jsonb,
  min_per_opportunity numeric(14,2),
  max_per_opportunity numeric(14,2),
  exclusivity_requirements jsonb NOT NULL DEFAULT '[]'::jsonb,
  approval_policy text NOT NULL DEFAULT 'manual',
  performance_targets jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','active','paused','completed','cancelled'
  )),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_org ON sponsorship_portfolios(organization_id);
CREATE INDEX IF NOT EXISTS idx_portfolio_status ON sponsorship_portfolios(status);

-- ─── 8. Portfolio Allocations ───

CREATE TABLE IF NOT EXISTS portfolio_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id uuid NOT NULL REFERENCES sponsorship_portfolios(id) ON DELETE CASCADE,
  opportunity_id uuid REFERENCES opportunities(id),
  package_id uuid REFERENCES sponsorship_packages(id),
  deal_id uuid REFERENCES deals(id),
  -- Financials
  proposed_amount numeric(14,2) NOT NULL,
  reserved_amount numeric(14,2) NOT NULL DEFAULT 0,
  committed_amount numeric(14,2) NOT NULL DEFAULT 0,
  spent_amount numeric(14,2) NOT NULL DEFAULT 0,
  cancelled_amount numeric(14,2) NOT NULL DEFAULT 0,
  platform_fee numeric(14,2) NOT NULL DEFAULT 0,
  -- State
  status text NOT NULL DEFAULT 'proposed' CHECK (status IN (
    'proposed','reserved','committed','active','completed','cancelled'
  )),
  allocation_type text NOT NULL DEFAULT 'manual' CHECK (allocation_type IN (
    'manual','ai_recommended','hybrid'
  )),
  -- Audit
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Financial integrity
  CONSTRAINT alloc_financial_integrity
    CHECK (reserved_amount + committed_amount + spent_amount + cancelled_amount <= proposed_amount * 1.001)
);

CREATE INDEX IF NOT EXISTS idx_alloc_portfolio ON portfolio_allocations(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_alloc_status ON portfolio_allocations(status);

-- ─── 9. Agreements ───

CREATE TABLE IF NOT EXISTS agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id uuid REFERENCES deals(id),
  portfolio_allocation_id uuid REFERENCES portfolio_allocations(id),
  sponsor_org_id uuid NOT NULL REFERENCES organizations(id),
  creator_org_id uuid NOT NULL REFERENCES organizations(id),
  -- Terms
  title text NOT NULL,
  total_value numeric(14,2) NOT NULL,
  currency char(3) NOT NULL DEFAULT 'SAR',
  start_date date,
  end_date date,
  terms_summary text,
  full_terms_url text,
  -- Status
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','pending_sponsor','pending_creator','both_accepted',
    'active','completed','disputed','cancelled'
  )),
  sponsor_accepted_at timestamptz,
  sponsor_accepted_by uuid REFERENCES users(id),
  creator_accepted_at timestamptz,
  creator_accepted_by uuid REFERENCES users(id),
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_agreements_sponsor ON agreements(sponsor_org_id);
CREATE INDEX IF NOT EXISTS idx_agreements_creator ON agreements(creator_org_id);
CREATE INDEX IF NOT EXISTS idx_agreements_status ON agreements(status);

-- ─── 10. Contractual Deliverables ───

CREATE TABLE IF NOT EXISTS contractual_deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  -- Details
  title_en text NOT NULL,
  title_ar text,
  deliverable_type text CHECK (deliverable_type IN (
    'social_post','video','podcast_episode','podcast_ad','banner',
    'logo_placement','brand_mention','event_branding','product_sampling',
    'campaign_link','promo_code','report','other'
  )),
  quantity integer NOT NULL DEFAULT 1,
  deadline date,
  financial_value numeric(14,2),
  -- Acceptance
  acceptance_criteria text,
  required_evidence_types jsonb NOT NULL DEFAULT '[]'::jsonb,
  approval_required boolean NOT NULL DEFAULT true,
  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending','submitted','under_review','approved','rejected',
    'remediation','verified','disputed'
  )),
  completed_at timestamptz,
  -- Remediation
  remediation_deadline date,
  remediation_notes text,
  -- Payment link
  payment_milestone_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deliverables_agreement ON contractual_deliverables(agreement_id);
CREATE INDEX IF NOT EXISTS idx_deliverables_status ON contractual_deliverables(status);
CREATE INDEX IF NOT EXISTS idx_deliverables_deadline ON contractual_deliverables(deadline) WHERE status NOT IN ('verified','approved');

-- ─── 11. Creative Submissions ───

CREATE TABLE IF NOT EXISTS creative_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  deliverable_id uuid REFERENCES contractual_deliverables(id),
  submitted_by uuid REFERENCES users(id),
  -- Content
  content_type text CHECK (content_type IN (
    'image','video','audio','script','post','banner','design','document','other'
  )),
  title text,
  description text,
  file_url text,
  file_hash text,
  version_number integer NOT NULL DEFAULT 1,
  -- Review
  status text NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft','submitted','under_review','approved','revision_requested','rejected'
  )),
  reviewer_id uuid REFERENCES users(id),
  reviewed_at timestamptz,
  review_comments text,
  -- Version tracking
  previous_version_id uuid REFERENCES creative_submissions(id),
  invalidates_approval boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creative_agreement ON creative_submissions(agreement_id);
CREATE INDEX IF NOT EXISTS idx_creative_deliverable ON creative_submissions(deliverable_id);
CREATE INDEX IF NOT EXISTS idx_creative_status ON creative_submissions(status);

-- ─── 12. Brand Guidelines ───

CREATE TABLE IF NOT EXISTS brand_guidelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  guideline_type text NOT NULL CHECK (guideline_type IN (
    'logo','color','typography','messaging','prohibited','link','asset','requirement'
  )),
  name text NOT NULL,
  description text,
  file_url text,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_brand_guide_org ON brand_guidelines(organization_id);

-- ─── 13. Campaign Evidence ───

CREATE TABLE IF NOT EXISTS campaign_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid REFERENCES agreements(id),
  deliverable_id uuid NOT NULL REFERENCES contractual_deliverables(id) ON DELETE CASCADE,
  -- Evidence
  evidence_type text NOT NULL CHECK (evidence_type IN (
    'url','screenshot','video','audio','photo','analytics',
    'report','document','attestation','other'
  )),
  source text CHECK (source IN (
    'self_reported','independent','platform','manual','automated'
  )),
  title text,
  description text,
  file_url text,
  file_hash text,
  source_url text,
  collection_timestamp timestamptz NOT NULL DEFAULT now(),
  -- Verification
  verification_method text,
  verification_result text DEFAULT 'pending' CHECK (verification_result IN (
    'pending','verified','failed','inconclusive','manual_required'
  )),
  confidence_level numeric(5,2) CHECK (confidence_level BETWEEN 0 AND 100),
  verified_by uuid REFERENCES users(id),
  verified_at timestamptz,
  verification_notes text,
  -- Integrity
  integrity_hash text,
  retention_until date,
  -- Audit
  submitted_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evidence_deliverable ON campaign_evidence(deliverable_id);
CREATE INDEX IF NOT EXISTS idx_evidence_agreement ON campaign_evidence(agreement_id);
CREATE INDEX IF NOT EXISTS idx_evidence_result ON campaign_evidence(verification_result);

-- ─── 14. Disputes ───

CREATE TABLE IF NOT EXISTS disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  deliverable_id uuid REFERENCES contractual_deliverables(id),
  raised_by uuid REFERENCES users(id),
  -- Details
  dispute_type text NOT NULL CHECK (dispute_type IN (
    'missing_deliverable','incorrect_creative','unauthorized_publication',
    'missing_logo','incorrect_duration','late_execution','removed_content',
    'inaccurate_metrics','rejected_evidence','financial','other'
  )),
  description text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN (
    'low','medium','high','critical'
  )),
  -- Resolution
  status text NOT NULL DEFAULT 'open' CHECK (status IN (
    'open','investigating','remediation','resolved','escalated','closed'
  )),
  assigned_to uuid REFERENCES users(id),
  resolution_summary text,
  resolved_at timestamptz,
  remediation_deadline date,
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_disputes_agreement ON disputes(agreement_id);
CREATE INDEX IF NOT EXISTS idx_disputes_status ON disputes(status);

-- ─── 15. Payment Milestones ───

CREATE TABLE IF NOT EXISTS payment_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id uuid NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  -- Details
  milestone_name text NOT NULL,
  milestone_order integer NOT NULL,
  percentage numeric(5,2) NOT NULL CHECK (percentage > 0 AND percentage <= 100),
  amount numeric(14,2) NOT NULL,
  currency char(3) NOT NULL DEFAULT 'SAR',
  trigger_condition text,
  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending','eligible','approved','processing','paid','disputed','refunded'
  )),
  eligible_at timestamptz,
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  paid_at timestamptz,
  payment_reference text,
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_milestones_agreement ON payment_milestones(agreement_id);
CREATE INDEX IF NOT EXISTS idx_milestones_status ON payment_milestones(status);

-- ─── 16. Orchestrator State ───

CREATE TABLE IF NOT EXISTS orchestrator_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key text UNIQUE NOT NULL,
  config_value jsonb NOT NULL,
  description text,
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO orchestrator_state (config_key, config_value, description) VALUES
  ('emergency_stop', '{"active": false}'::jsonb,
   'Emergency stop — when active, all agent execution is halted'),
  ('business_hours', '{"timezone": "Asia/Riyadh", "start": "09:00", "end": "18:00", "days": [0,1,2,3,4]}'::jsonb,
   'Business hours for outbound communication and customer-facing operations'),
  ('bot_a_targets', '{"weekly_sponsor_discoveries": 100, "weekly_seeker_discoveries": 100, "weekly_qualified_leads": 30, "weekly_matches": 20}'::jsonb,
   'Bot A — Business Development weekly targets'),
  ('bot_b_targets', '{"weekly_proposals": 20, "weekly_conversations": 15, "weekly_negotiations": 5, "weekly_closed_deals": 2}'::jsonb,
   'Bot B — Acquisition and Sales weekly targets'),
  ('bot_c_targets', '{"max_verification_turnaround_hours": 48, "target_compliance_rate": 95}'::jsonb,
   'Bot C — Campaign Assurance targets'),
  ('authority_limits', '{"max_sponsorship_amount": 500000, "max_discount_pct": 15, "max_outreach_per_day": 20, "require_human_above": 100000}'::jsonb,
   'Agent authority limits — financial and operational boundaries'),
  ('agent_priorities', '{"sponsor_acquisition": 8, "creator_acquisition": 7, "matching": 6, "follow_ups": 9, "campaign_assurance": 8, "renewals": 5}'::jsonb,
   'Task priority weights used by the orchestrator to schedule work')
ON CONFLICT (config_key) DO NOTHING;

-- ─── 17. Prospect CRM ───

CREATE TABLE IF NOT EXISTS prospect_crm (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_lead_id uuid REFERENCES growth_leads(id),
  -- Identity
  entity_name text NOT NULL,
  entity_type text CHECK (entity_type IN (
    'sponsor','brand','merchant','creator','influencer','podcast',
    'event','exhibition','conference','website','publisher'
  )),
  -- Details
  industry text,
  website text,
  country_code char(2) NOT NULL DEFAULT 'SA',
  city text,
  description text,
  -- Contact
  contact_email text,
  contact_phone text,
  contact_name text,
  -- Commercial signals
  commercial_signals jsonb NOT NULL DEFAULT '[]'::jsonb,
  opportunity_score integer CHECK (opportunity_score BETWEEN 0 AND 100),
  sponsorship_relevance text,
  -- Source
  source_url text,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  information_confidence text CHECK (information_confidence IN ('high','medium','low')),
  -- State
  crm_status text NOT NULL DEFAULT 'discovered' CHECK (crm_status IN (
    'discovered','qualified','contact_eligible','invited','interested',
    'registered','verified','publication_approved','published',
    'active_partner','rejected','opted_out','suspended','withdrawn'
  )),
  -- Contact eligibility
  contact_eligible boolean NOT NULL DEFAULT false,
  lawful_basis text,
  consent_status text,
  data_retention_until date,
  -- Dedup
  dedup_key text UNIQUE,
  -- Audit
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prospect_type ON prospect_crm(entity_type);
CREATE INDEX IF NOT EXISTS idx_prospect_status ON prospect_crm(crm_status);
CREATE INDEX IF NOT EXISTS idx_prospect_score ON prospect_crm(opportunity_score DESC) WHERE crm_status IN ('discovered','qualified');
CREATE INDEX IF NOT EXISTS idx_prospect_source ON prospect_crm(source_lead_id);

-- ─── Add back-reference from contractual_deliverables to payment_milestones ───

ALTER TABLE contractual_deliverables
  ADD CONSTRAINT fk_deliverable_milestone
  FOREIGN KEY (payment_milestone_id) REFERENCES payment_milestones(id);
