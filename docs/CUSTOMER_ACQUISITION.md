# Customer Acquisition — Bot B (Dealmaker)

## Overview

Bot B (`lib/bot-b-dealmaker.ts`) prepares proposals, manages negotiations, and drives deals to agreement — all within predefined authority limits that prevent unauthorized commitments.

## Architecture

```
┌──────────────┐     ┌──────────────┐     ┌──────────────────┐
│ Proposal      │────▶│ Negotiation   │────▶│ Agreement        │
│ Preparation   │     │ Management    │     │ Finalization      │
└──────────────┘     └──────────────┘     └──────────────────┘
       │                     │                       │
   Package summary       Counter-offers          Requires human
   Deliverables         Concession tracking      approval above
   USPs & timeline      Deadline management      authority limits
```

## Authority Limits

Bot B operates under strict authority limits stored in `orchestrator_state`:

| Parameter | Default | Description |
|-----------|---------|-------------|
| `maxSponsorshipAmount` | 500,000 SAR | Maximum deal value Bot B can propose |
| `maxDiscountPct` | 15% | Maximum discount on package pricing |
| `requireHumanAbove` | 100,000 SAR | Deals above this require human approval |
| `maxOutreachPerDay` | 20 | Daily outreach rate limit |

**Bot B must never make unauthorized binding financial or contractual commitments.** Any deal exceeding authority limits sets `requiresHumanApproval: true` and advances to `approval_pending` stage.

## Proposal Drafts

Each proposal draft includes:
- Prospect reference and name
- Proposal type: `sponsorship`, `co_sponsorship`, or `partnership`
- Package summary with estimated value and currency
- Deliverables list and timeline
- Unique selling points

## Negotiation State

The negotiation tracker maintains:
- Current offer and counter-offer amounts
- Concessions made by each party
- Deadlines per deliverable item
- Authority limit for the current negotiator
- Human approval flag

## Communication Gateway

Bot B uses `lib/communication.ts` for all outreach:
1. Checks consent eligibility via `checkSendEligibility()`
2. Verifies DNC (Do Not Contact) registry
3. Validates that the communication channel has consent
4. Sends only through approved, configured channels

**Outbound communication is disabled until required permissions, credentials, and regulatory controls are confirmed.**

## Pipeline Stage Transitions

Bot B manages these stage transitions:
- `matched → proposal_prepared` — draft proposal created
- `proposal_prepared → contacted` — outreach sent (requires consent)
- `contacted → interested` — positive response received
- `interested → negotiating` — active deal room opened
- `negotiating → approval_pending` — terms agreed, needs human sign-off

## Security Constraints

- **No unauthorized commitments**: Bot B cannot approve binding payments or make contractual commitments without human approval above authority limits.
- **Consent-first outreach**: Every message checks `hasConsent()` before sending.
- **Communication disabled by default**: Actual outbound communication (email, WhatsApp, SMS) is disabled until channel credentials and regulatory controls are confirmed.
- **Honesty about integrations**: Never show payment, escrow, e-signature, or email as working unless configured and exercised by a passing test.

## Database Tables

- `pipeline_entries` — deal pipeline with stage tracking
- `communication_messages` — all outbound message records
- `consent_records` — consent verification trail
- `dnc_registry` — do-not-contact list

## API Endpoints

- `GET /api/pipeline` — Pipeline entries
- `POST /api/pipeline` — Advance pipeline stage
- `POST /api/cron/agents` — Trigger agent execution
