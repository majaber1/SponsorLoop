# SponsorLoop — Data Model Reference

> Auto-generated architecture document. Source of truth: `sql/schema.sql` + migrations 001–010.

## Entity-Relationship Overview

```mermaid
erDiagram
    organizations ||--o{ users : "memberships"
    organizations ||--o{ opportunities : "owns"
    organizations ||--o{ campaigns : "runs"
    organizations ||--o{ sponsor_metrics : "tracked"
    organizations ||--o{ sponsorship_packages : "offers"
    opportunities ||--o{ inventory_packages : "contains"
    opportunities ||--o{ sponsorship_packages : "extends"
    campaigns ||--o{ matches : "produces"
    campaigns ||--o{ deals : "closes"
    campaigns ||--o{ campaign_eligibility_checks : "requires"
    deals ||--o{ deal_events : "logs"
    deals ||--o{ proposals : "negotiates"
    deals ||--o{ deal_messages : "communicates"
    deals ||--o{ reviews : "rated"
    showcase_entities ||--o{ match_results : "scored"
    match_results ||--o{ pipeline_entries : "feeds"
    growth_leads ||--o{ pipeline_entries : "tracked"
    agent_jobs ||--o{ agent_runs : "executes"
    agent_schedules ||--o{ agent_jobs : "triggers"
```

## Core Domain Tables

### Organizations
| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| id | uuid | PK | |
| name_ar | text | | Arabic name |
| name_en | text | NOT NULL | English name |
| org_type | text | CHECK 7 values | brand, rights_holder, creator, agency, community, media, other |
| country_code | char(2) | DEFAULT 'SA' | ISO country |
| city | text | | |
| verification_status | text | CHECK 4 values | pending, verified, rejected, suspended |
| commercial_registration | text | | Saudi CR number |
| mawthooq_license | text | | MC e-commerce license |

### Users & Memberships
- **users**: email (unique), display_name, password_hash (bcrypt), locale (ar/en)
- **memberships**: composite PK (organization_id, user_id), role in {advertiser, owner, agency, admin, finance, reviewer}

### Opportunities
Sponsorship slots listed by rights holders / creators.

Key columns: category (11 types), title_ar/en, starting_price, estimated_reach, audience_json, format_json, trust_score, availability_score, performance_score, status (draft, published, paused, archived).

### Inventory Packages
Per-opportunity packages with name, price, quantity, entitlements (JSONB), status.

### Campaigns
Sponsor-initiated campaigns: title, objective, target_audience (JSONB), budget, geography, preferred categories, status (draft, active, paused, completed, cancelled), scheduling (starts_at, ends_at).

### Matches
Engine output linking campaign to opportunity: overall_score (0-100), component scores (JSONB), bilingual reasons, status (suggested, accepted, rejected, expired).

### Deals
Full lifecycle from proposal to renewal. 22 standard stages + pilot-specific stages. References: campaign, opportunity, sponsor/creator orgs, proposed package, payment terms, measurement plan.

### Deal Events / Messages / Proposals / Reviews
Audit trail and communication layer for active deals.

## Growth & Scouting (Migrations 006-009)

### growth_leads
External leads discovered by scout agents or manual import. Fields: source, platform, profile data, outreach_status, opt_in flags, budget_estimate, DNC enforcement columns.

### party_verifications
8 verification types (identity, commercial_registration, mawthooq_license, platform_account, payment_method, paidPromotionDisclosure, content_review, compliance_check). Status: pending, approved, rejected, expired. Linked to organization.

### campaign_eligibility_checks
8 check types blocking campaign activation. Status: pending, passed, failed, waived. `checkCampaignReleasable()` enforces all required checks before campaign goes active.

### growth_imports
Bulk import batches with dedup via canonical_id/domain.

## Showcase & Agents (Migration 010)

### showcase_entities
Demo entities with is_demo=true flag. Never mixed with production data. entity_type in {sponsor, creator, event, podcast, exhibition, publisher}. Contains packages (JSONB), estimated_reach, audience_demographics. verification_status always 'demo' for showcase.

### match_results (Enhanced)
Extended scoring beyond the core matches table: match_score (0-100), score_components (JSONB breakdown), commercial_rationale, audience_alignment, proposed_package, recommended_budget, estimated_impact, potential_risks, next_action. is_estimate flag + data_sources array.

### agent_jobs
Job queue: agent_type in {scout_a, dealmaker_b, matching, maintenance}. Status lifecycle: pending, running, completed, failed, cancelled. Idempotency via unique idempotency_key. Budget tracking: api_calls_used, tokens_used. Retry with backoff: retry_count, max_retries, next_retry_at.

### agent_schedules
Cron-based scheduling per agent. Timezone-aware (default Asia/Riyadh). Safety: max_concurrent, budget_limit_daily, api_calls_today. Pause/resume with audit (paused_by, paused_reason).

### agent_runs
Execution metrics per job run: entities_discovered/qualified/skipped, errors_encountered, duration_ms, log_entries (JSONB).

### pipeline_entries
12-stage commercial pipeline: discovered, qualified, matched, proposal_prepared, contacted, interested, negotiating, approval_pending, agreement_signed, campaign_active, campaign_completed, renewal. Links to growth_leads, showcase_entities, organizations, match_results, deals.

### sponsor_metrics
Pre-computed dashboard data: financial (invested, budget, revenue, fees), performance (impressions, reach, engagement, clicks, leads, conversions), computed ratios (ROAS, CPA, CPL, CTR). is_estimate flag + data_sources for transparency.

### sponsorship_packages
Creator/owner packages with deliverables, reach, duration, exclusivity. Availability tracking via quantity_total / quantity_sold.

## Data Flow Diagram

```mermaid
flowchart TB
    subgraph Discovery["Discovery Layer"]
        BotA[Bot A: Scout] --> GL[growth_leads]
        GL --> PV[party_verifications]
        GL --> PE[pipeline_entries]
    end
    subgraph Matching["Matching Layer"]
        SE[showcase_entities] --> MR[match_results]
        OPP[opportunities] --> M[matches]
        CAM[campaigns] --> M
        MR --> PE
    end
    subgraph Commercial["Commercial Layer"]
        PE --> D[deals]
        D --> DE[deal_events]
        D --> PR[proposals]
        D --> DM[deal_messages]
        BotB[Bot B: Deal Maker] --> PE
        BotB --> D
    end
    subgraph Runtime["Agent Runtime"]
        AS[agent_schedules] --> AJ[agent_jobs]
        AJ --> AR[agent_runs]
        AJ -.-> BotA
        AJ -.-> BotB
    end
    subgraph Dashboard["Dashboard Layer"]
        SM[sponsor_metrics] --> |aggregates| D
        SP[sponsorship_packages] --> OPP
        CE[campaign_eligibility_checks] --> CAM
    end
```

## Security & Compliance Invariants

1. **Demo isolation**: showcase_entities.is_demo = true; never joined with production records for real transactions
2. **No fabricated metrics**: all metrics carry data_sources[] and is_estimate flag; computed_at timestamps
3. **Eligibility gate**: campaigns cannot activate until all required campaign_eligibility_checks pass
4. **DNC enforcement**: growth_leads.dnc_status checked before any outreach
5. **Audit trail**: deal_events, audit_log track all state transitions with actor and timestamp
6. **Verification chain**: party_verifications required before organization can transact
7. **Budget limits**: agent_schedules enforce daily API call budgets; agent_jobs track consumption
