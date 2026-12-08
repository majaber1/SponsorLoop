CREATE TABLE IF NOT EXISTS growth_leads(
    id uuid PRIMARY KEY,
    side text NOT NULL CHECK(side IN ('creator','brand')),
    name text NOT NULL,
    handle text,
    platform text NOT NULL,
    profile_url text,
    source text NOT NULL,
    city text,
    categories jsonb NOT NULL DEFAULT '[]',
    audience jsonb NOT NULL DEFAULT '[]',
    followers integer NOT NULL DEFAULT 0,
    avg_views integer NOT NULL DEFAULT 0,
    engagement_rate numeric NOT NULL DEFAULT 0,
    rate_min numeric NOT NULL DEFAULT 0,
    rate_max numeric NOT NULL DEFAULT 0,
    budget_min numeric NOT NULL DEFAULT 0,
    budget_max numeric NOT NULL DEFAULT 0,
    mawthooq_status text NOT NULL DEFAULT 'unknown',
    mawthooq_reference text,
    status text NOT NULL DEFAULT 'discovered',
    qualification_score integer NOT NULL DEFAULT 0,
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );

CREATE TABLE IF NOT EXISTS growth_outreach(
    id uuid PRIMARY KEY,
    lead_id uuid NOT NULL REFERENCES growth_leads(id) ON DELETE CASCADE,
    channel text NOT NULL,
    status text NOT NULL DEFAULT 'draft',
    message_ar text NOT NULL,
    message_en text NOT NULL,
    approved_by uuid REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    approved_at timestamptz,
    sent_at timestamptz
  );

CREATE INDEX IF NOT EXISTS idx_growth_leads_side_status ON growth_leads(side,status);

CREATE INDEX IF NOT EXISTS idx_growth_outreach_status ON growth_outreach(status);
