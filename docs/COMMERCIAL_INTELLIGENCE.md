# Commercial Intelligence — Bot A (Scout)

## Overview

Bot A (`lib/bot-a-scout.ts`) is the autonomous discovery engine that finds, qualifies, and scores potential sponsorship prospects. It operates within strict consent and governance boundaries.

## Architecture

```
┌───────────────┐     ┌──────────────┐     ┌─────────────────┐
│  Discovery     │────▶│ Qualification │────▶│ Pipeline Entry   │
│  Sources       │     │  Scoring      │     │ (stage: discovered)│
└───────────────┘     └──────────────┘     └─────────────────┘
       │                     │                       │
   Brave Search         Score ≥ 60              Private until
   YouTube Data         → qualified             publication
   CSV Import                                   approval
   Manual/Referral
```

## Discovery Sources

| Source | Type | Implementation |
|--------|------|----------------|
| `brave_search` | Web search for commercial signals | External API (not yet configured) |
| `youtube_data` | YouTube Data API for creators | External API (not yet configured) |
| `csv_import` | Bulk import from spreadsheets | Implemented |
| `manual` | Human-entered prospects | Implemented |
| `referral` | Referred by existing contacts | Implemented |

## Entity Types

Bot A discovers five entity types: `sponsor`, `creator`, `event`, `exhibition`, `podcast`.

Each discovered entity records:
- Name, type, source, source URL
- Industry, country, city
- Commercial signals (array of indicators)
- Opportunity score (0–100)
- Confidence level (high/medium/low)

## Qualification Scoring

Prospects are scored on a 0–100 scale across dimensions:
- **Industry alignment** — match with active campaign requirements
- **Geographic relevance** — Saudi-first, GCC expansion ready
- **Commercial signals** — active sponsorship activity, budget indicators
- **Audience fit** — demographic and interest overlap

A score ≥ 60 marks the prospect as `qualified` and advances it to pipeline stage `qualified`.

## Pipeline Integration

Qualified prospects enter the CRM pipeline (`lib/prospect-crm.ts`) at stage `discovered`, then advance through:
`discovered → qualified → matched → proposal_prepared → contacted → interested → negotiating → approval_pending → agreement_signed → campaign_active → campaign_completed → renewal`

## Security Constraints

- **No fabricated data**: Every metric carries its source and `fetched_at` timestamp. No invented trust scores, testimonials, reach, or metrics.
- **No scraping**: Platform data only through official APIs with the owner's OAuth or documented public endpoints.
- **Profiles private until published**: Discovered profiles remain private until explicit publication approval is obtained via `lib/consent.ts`.
- **Consent-first**: No outreach without explicit consent through the consent gateway.

## Orchestrator Control

Bot A checks `shouldExecute()` from `lib/orchestrator.ts` before every task. The orchestrator can:
- Pause/resume the agent via emergency stop
- Set budget limits on API usage
- Adjust task priorities
- Rate-limit discovery queries

## Database Tables

- `prospects` — discovered entities and their scores
- `pipeline_entries` — CRM pipeline tracking
- `agent_jobs` / `agent_runs` — execution history

## API Endpoints

- `GET /api/prospects` — List prospects (admin only)
- `GET /api/pipeline?view=summary` — Pipeline stage counts
- `POST /api/cron/agents` — Trigger agent execution cycle
