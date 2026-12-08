# Agent Architecture

> Last updated: 2026-12-07

## 1. Overview

SponsorLoop deploys two autonomous AI agents that operate as background business acquisition and deal execution processes. They complement the direct customer acquisition channel by continuously discovering commercial opportunities and driving them toward closed deals.

```mermaid
graph TB
    subgraph "Trigger Layer"
        CRON[Vercel Cron Scheduler]
        EVENT[Database Event Triggers]
        ADMIN[Admin Manual Trigger]
    end

    subgraph "Bot A — Opportunity Scout"
        A1[Source Discovery]
        A2[Data Extraction]
        A3[Normalization]
        A4[Dedup Check]
        A5[Source Verification]
        A6[Lead Qualification]
        A7[Compliance Screening]
        A8[Commercial Scoring]
        A9[Save Qualified Lead]
    end

    subgraph "Handover"
        HO[Qualified Lead Queue]
    end

    subgraph "Bot B — Deal Maker"
        B1[Review Qualified Leads]
        B2[Find Counterparties]
        B3[Generate Match Score]
        B4[Prepare Proposal]
        B5[Verify Contact Permission]
        B6[Outreach Approval Gate]
        B7[Send Communication]
        B8[Monitor Response]
        B9[Negotiate Terms]
        B10[Compliance & Eligibility]
        B11[Human Approval]
        B12[Agreement Execution]
        B13[Campaign Activation]
    end

    subgraph "Data Layer"
        GL[(growth_leads)]
        PV[(party_verifications)]
        EC[(campaign_eligibility_checks)]
        CS[(campaign_shortlists)]
        DEALS[(deals)]
        JOBS[(agent_jobs — planned)]
    end

    CRON --> A1
    EVENT --> B1
    ADMIN --> A1
    ADMIN --> B1

    A1 --> A2 --> A3 --> A4 --> A5 --> A6 --> A7 --> A8 --> A9
    A9 --> HO
    HO --> B1

    B1 --> B2 --> B3 --> B4 --> B5 --> B6 --> B7 --> B8 --> B9 --> B10 --> B11 --> B12 --> B13

    A9 --> GL
    A5 --> PV
    B3 --> CS
    B10 --> EC
    B12 --> DEALS
```

## 2. Bot A — Autonomous Opportunity Scout

### 2.1 Purpose

Continuously discover potential sponsors, creators, influencers, podcasts, exhibitions, events, and digital publishers. Qualify and score them for the commercial pipeline.

### 2.2 Discovery Sources

| Source | Type | Status | Access Method |
|--------|------|--------|--------------|
| Public websites | Sponsors, events | **Planned** | Approved search APIs |
| Event directories | Exhibitions, conferences | **Planned** | Public endpoints |
| Official exhibition calendars | Saudi/GCC events | **Planned** | Manual + API |
| YouTube | Creators, podcasts | **Planned** | YouTube Data API v3 |
| TikTok | Creators, influencers | **Gated** | TikTok Business API |
| Public Telegram channels | Communities, announcements | **Planned** | Telegram Bot API |
| Business directories | Saudi CR registry | **Planned** | Manual + elan.mc.gov.sa |
| CSV imports | Bulk leads | **Existing** | `lib/scouting.ts` importLeads() |
| Manual entry | Admin-entered leads | **Existing** | Growth Console UI |

### 2.3 Workflow Detail

```mermaid
flowchart TD
    START([Scheduled Trigger / Manual]) --> PICK[Pick Next Source]
    PICK --> FETCH[Fetch Source Data]
    FETCH --> EXTRACT[Extract Entity Info]
    EXTRACT --> NORMALIZE[Normalize Fields]
    NORMALIZE --> DEDUP{Duplicate?}
    DEDUP -->|Yes — canonical_id or domain match| SKIP[Skip — Log Duplicate]
    DEDUP -->|No| VERIFY[Verify Source Authenticity]
    VERIFY --> QUALIFY{Meets Minimum Criteria?}
    QUALIFY -->|No| DISCARD[Discard — Below Threshold]
    QUALIFY -->|Yes| DNC{On DNC List?}
    DNC -->|Yes| BLOCK[Block — DNC Enforced]
    DNC -->|No| COMPLIANCE[Compliance Screening]
    COMPLIANCE --> SCORE[Calculate Qualification Score]
    SCORE --> SAVE[Save to growth_leads]
    SAVE --> NOTIFY[Notify Bot B Queue]
    NOTIFY --> NEXT[Next Source or Sleep]

    SKIP --> NEXT
    DISCARD --> NEXT
    BLOCK --> NEXT
```

### 2.4 Lead Data Model

Each discovered lead must include:

| Field | Source | Required |
|-------|--------|----------|
| `name` | Extracted | Yes |
| `side` | Classified (creator/brand) | Yes |
| `platform` | Detected | Yes |
| `profile_url` | Extracted | When available |
| `source` | Discovery source identifier | Yes |
| `source_date` | Discovery timestamp | Yes |
| `city` | Extracted or inferred | When available |
| `categories` | Classified | Yes |
| `canonical_id` | Computed (dedup key) | When profile_url available |
| `domain` | Computed (sponsors) | When website available |
| `qualification_score` | Computed | Yes |
| `mawthooq_status` | Registry check or "unknown" | Yes |
| `status` | "discovered" | Yes |
| `do_not_contact` | DNC check | Yes |

### 2.5 Deduplication Strategy

**Existing implementation** (`lib/scouting.ts`):

1. **Creator dedup**: `canonicalChannelId()` extracts platform-specific canonical IDs:
   - YouTube: `yt:{channel_or_handle}`
   - TikTok: `tt:{username}`
   - Instagram: `ig:{username}`
   - Unique index on `canonical_id`

2. **Sponsor dedup**: `normalizeDomain()` extracts root domain from website URL
   - Index on `domain` for brand-side lookups

3. **Import dedup**: Each CSV import tracks `created_count`, `duplicate_count`, `error_count`

### 2.6 Qualification Scoring

Planned scoring factors:

| Factor | Weight | Description |
|--------|--------|-------------|
| Audience size | 20% | Followers, subscribers, event capacity |
| Engagement quality | 20% | Engagement rate, view counts |
| Category relevance | 15% | Match to platform categories |
| Geographic fit | 15% | Saudi/GCC presence |
| Commercial signals | 15% | Budget indicators, sponsorship history |
| Compliance readiness | 15% | Mawthooq status, CR status |

## 3. Bot B — Autonomous Sponsorship Deal Maker

### 3.1 Purpose

Take qualified leads and drive them through the commercial pipeline: match sponsors with opportunities, generate proposals, manage outreach, negotiate terms, and prepare deals for human approval and execution.

### 3.2 Workflow Detail

```mermaid
flowchart TD
    START([New Qualified Lead / Scheduled Run]) --> REVIEW[Review Lead Profile]
    REVIEW --> MATCH[Find Counterparty Matches]
    MATCH --> SCORE[Generate Match Scores]
    SCORE --> FILTER{Score >= Threshold?}
    FILTER -->|No| PARK[Park for Future Review]
    FILTER -->|Yes| SHORTLIST[Add to Campaign Shortlist]
    SHORTLIST --> PROPOSAL[Generate Proposal]
    PROPOSAL --> PERMISSION{Contact Permission?}
    PERMISSION -->|No| WAIT[Wait for Opt-in]
    PERMISSION -->|Yes| APPROVAL{Outreach Pre-approved?}
    APPROVAL -->|No| ESCALATE[Request Human Approval]
    APPROVAL -->|Yes| SEND[Prepare Outreach]
    ESCALATE -->|Approved| SEND
    ESCALATE -->|Denied| PARK
    SEND --> MONITOR[Monitor Response]
    MONITOR --> RESPONSE{Response?}
    RESPONSE -->|No response| FOLLOWUP{Within Follow-up Window?}
    FOLLOWUP -->|Yes| SCHEDULE_FU[Schedule Follow-up]
    FOLLOWUP -->|No| CLOSE_COLD[Close as Cold]
    RESPONSE -->|Interested| NEGOTIATE[Enter Negotiation]
    RESPONSE -->|Declined| CLOSE_DECLINED[Close as Declined]
    NEGOTIATE --> TERMS[Prepare Final Terms]
    TERMS --> ELIGIBILITY[Run Eligibility Gate]
    ELIGIBILITY --> ELIGIBLE{All Checks Pass?}
    ELIGIBLE -->|No| BLOCK_DEAL[Block — Show Reasons]
    ELIGIBLE -->|Yes| HUMAN[Request Human Approval]
    HUMAN -->|Approved| AGREEMENT[Prepare Agreement]
    HUMAN -->|Denied| CLOSE_DENIED[Close as Denied]
    AGREEMENT --> ACTIVATE[Activate Campaign]
    ACTIVATE --> PERFORMANCE[Monitor Performance]

    SCHEDULE_FU --> MONITOR
```

### 3.3 Commercial Authority Limits

Bot B operates within configurable boundaries:

| Parameter | Default | Admin-Configurable |
|-----------|---------|-------------------|
| Max deal value without human approval | 0 SAR | Yes |
| Max outreach per day | 10 | Yes |
| Max follow-ups per lead | 3 | Yes |
| Follow-up interval | 48 hours | Yes |
| Negotiation discount limit | 0% | Yes |
| Communication hours (AST) | 09:00–18:00 | Yes |
| Auto-accept threshold | Disabled | Yes |

### 3.4 Safety Controls

1. **DNC enforcement**: `isDoNotContact()` guard on every outreach attempt
2. **Eligibility gate**: `checkCampaignReleasable()` blocks campaign activation when blocking checks have status NOT IN ('passed', 'waived')
3. **Party verification**: 8-type verification matrix (identity, account control, representative authority, CR, business verification, Mawthooq licence, Mawthooq applicability, budget authority)
4. **Audit trail**: All agent actions logged with actor, timestamp, and before/after state
5. **Opt-in tracking**: `opted_in` / `opted_in_at` fields — no outreach without consent
6. **Operating budget**: Planned daily/monthly spend caps on API calls and outreach

## 4. Bot A → Bot B Handover

```mermaid
sequenceDiagram
    participant Scheduler
    participant BotA as Bot A — Scout
    participant DB as PostgreSQL
    participant Queue as Job Queue
    participant BotB as Bot B — Deal Maker

    Scheduler->>BotA: Trigger discovery run
    BotA->>BotA: Fetch source, extract, normalize
    BotA->>DB: Check canonical_id / domain (dedup)
    DB-->>BotA: No duplicate found
    BotA->>DB: Check DNC list
    DB-->>BotA: Not on DNC
    BotA->>BotA: Qualify and score lead
    BotA->>DB: INSERT growth_leads (status=discovered)
    BotA->>Queue: Enqueue "new_qualified_lead" event

    Queue->>BotB: Dequeue lead event
    BotB->>DB: SELECT lead details
    BotB->>DB: SELECT potential counterparties
    BotB->>BotB: Run matching algorithm
    BotB->>DB: INSERT campaign_shortlists
    BotB->>DB: Check party_verifications
    BotB->>DB: Check campaign_eligibility_checks

    alt All checks pass
        BotB->>DB: INSERT proposal
        BotB->>Queue: Enqueue "outreach_pending_approval"
    else Missing verification
        BotB->>DB: CREATE party_verification (status=pending)
        BotB->>Queue: Enqueue "verification_needed"
    end
```

### 4.1 Handover Contract

Bot A passes to Bot B:

| Field | Description |
|-------|-------------|
| `lead_id` | UUID of the growth_leads record |
| `side` | "creator" or "brand" |
| `qualification_score` | 0–100 numerical score |
| `categories` | Business/content categories |
| `mawthooq_status` | Current Mawthooq verification state |
| `commercial_registration` | CR number if known |
| `source` | How the lead was discovered |

Bot B decides:
- Whether to match immediately or park
- Which counterparties to evaluate
- Whether verification is needed before outreach
- Whether human approval is required

## 5. Scheduling Architecture

### 5.1 Recommended Architecture (Vercel-compatible)

```
┌─────────────────────────────────────────────┐
│  Vercel Cron (vercel.json)                  │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │ /api/cron/   │  │ /api/cron/           │  │
│  │ bot-a-scan   │  │ bot-b-pipeline       │  │
│  │ Every 6h     │  │ Every 1h             │  │
│  └──────┬───────┘  └──────────┬───────────┘  │
│         │                     │              │
│  ┌──────▼─────────────────────▼───────────┐  │
│  │          agent_jobs table              │  │
│  │  id | type | status | payload | ...    │  │
│  │  Durable state across invocations      │  │
│  └────────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

### 5.2 Job Table Schema (Planned)

```sql
CREATE TABLE agent_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL,          -- 'bot_a_scan', 'bot_b_match', 'bot_b_outreach', etc.
  status text NOT NULL DEFAULT 'pending',  -- pending, running, completed, failed, cancelled
  priority integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}',
  result jsonb,
  error_message text,
  retry_count integer NOT NULL DEFAULT 0,
  max_retries integer NOT NULL DEFAULT 3,
  idempotency_key text UNIQUE,     -- prevents duplicate execution
  locked_at timestamptz,           -- concurrency control
  locked_by text,                  -- worker identifier
  scheduled_for timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_jobs_pending ON agent_jobs(status, priority DESC, scheduled_for)
  WHERE status = 'pending';
```

### 5.3 Schedules (Asia/Riyadh)

| Task | Frequency | Trigger | Notes |
|------|-----------|---------|-------|
| Bot A discovery scan | Every 6 hours | Vercel Cron | Rotates through sources |
| New lead processing | Event-driven | DB insert trigger | Immediate qualification |
| Matching engine | Every hour + on entity change | Cron + event | Evaluates all combinations |
| Bot B pipeline | Every hour | Vercel Cron | Processes pending outreach, follow-ups |
| Follow-up scheduler | Per business rules | Bot B decides | Within approved communication windows |
| Daily summary | Daily 08:00 AST | Vercel Cron | Management performance report |

### 5.4 Concurrency & Idempotency

- **Locking**: `locked_at` + `locked_by` with timeout — prevents two Cron invocations from processing the same job
- **Idempotency**: `idempotency_key` unique constraint — same source + entity won't create duplicate jobs
- **Retry**: Exponential backoff with `retry_count` tracking; max 3 retries by default
- **Rate limiting**: Per-source and per-API rate counters in `agent_rate_limits` table
- **Emergency stop**: Admin-settable `agent_config.emergency_stop` flag checked before each job execution

### 5.5 Vercel Cron Configuration (Planned)

```json
{
  "crons": [
    {
      "path": "/api/cron/bot-a-scan",
      "schedule": "0 */6 * * *"
    },
    {
      "path": "/api/cron/bot-b-pipeline",
      "schedule": "0 * * * *"
    },
    {
      "path": "/api/cron/matching",
      "schedule": "30 * * * *"
    },
    {
      "path": "/api/cron/daily-summary",
      "schedule": "0 5 * * *"
    }
  ]
}
```

## 6. Existing Infrastructure (Reusable)

| Component | Location | Reuse |
|-----------|----------|-------|
| Growth leads table & CRUD | `lib/growth-engine.ts` | Direct — Bot A writes here |
| Scouting extensions (dedup, DNC, verification) | `lib/scouting.ts` | Direct — both bots use |
| Matching engine (8-factor scoring) | `lib/matching.ts` | Extend for agent-driven matching |
| Eligibility gate | `lib/scouting.ts` checkCampaignReleasable() | Direct — Bot B checks before activation |
| Deal transitions | `lib/deal-transitions.ts` | Direct — Bot B advances deal stages |
| Audit logging | `lib/audit.ts` | Direct — all agent actions logged |
| Admin scouting API | `app/api/admin/scouting/route.ts` | Extend for agent management endpoints |

## 7. Missing Components

| Component | Required For | Priority |
|-----------|-------------|----------|
| `agent_jobs` table + migration | Job scheduling | Critical |
| `agent_config` table | Runtime configuration | Critical |
| `/api/cron/bot-a-scan` route | Bot A execution | High |
| `/api/cron/bot-b-pipeline` route | Bot B execution | High |
| `/api/cron/matching` route | Automated matching | High |
| `lib/agent-runtime.ts` | Job processing, locking, retry | High |
| `lib/discovery/` modules | Per-source discovery adapters | Medium |
| `lib/proposal-generator.ts` | AI proposal creation | Medium |
| `vercel.json` cron config | Scheduled triggers | High |
| Agent dashboard UI | Monitoring, manual control | Medium |
| API usage tracking table | Budget monitoring | Medium |
| Alert/notification on agent failures | Operational health | Low |

## 8. Security & Compliance Boundaries

### 8.1 Agent-Specific Security

- Agents MUST NOT make unauthorized contractual commitments
- Agents MUST NOT fabricate customer data, responses, or metrics
- Agents MUST NOT bypass eligibility controls or DNC lists
- Agents MUST NOT contact opted-out organizations
- Agents MUST NOT negotiate outside approved commercial limits
- All agent actions MUST have an audit trail
- API keys MUST be stored in environment variables, never in code or logs

### 8.2 Data Privacy (PDPL Compliance)

- Contact data handling requires lawful basis
- Outreach requires opt-in or legitimate interest assessment
- Data minimization: only collect what's needed for qualification
- Right to erasure: DNC + data deletion capability
- Cross-border transfer: data stays in Saudi/GCC region where possible

### 8.3 Regulatory Compliance

- **Mawthooq**: Saudi Electronic Advertising Certification — Ministry of Commerce
- **Paid promotion disclosure**: Electronic Advertising Regulation — Ministry of Commerce (NOT CMA)
- **Commercial Registration**: Saudi CR verification via mc.gov.sa
- **PDPL**: Saudi Personal Data Protection Law — SDAIA

All regulatory source tracking is maintained in `REGULATORY_SOURCES_REVIEWED` in `lib/scouting.ts` with status, review dates, and manual verification notes.
