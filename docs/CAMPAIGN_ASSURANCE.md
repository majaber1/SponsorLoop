# Campaign Assurance — Bot C (Assurance)

## Overview

Bot C (`lib/bot-c-assurance.ts`) is the autonomous quality assurance agent that verifies deliverable execution, tracks milestones, manages evidence, and escalates issues. It ensures that every contractual obligation is met before fund release.

## Architecture

```
┌─────────────────┐     ┌──────────────┐     ┌──────────────────┐
│ Deliverable      │────▶│ Evidence      │────▶│ Compliance       │
│ Verification     │     │ Assessment    │     │ Report           │
└─────────────────┘     └──────────────┘     └──────────────────┘
       │                       │                       │
   Check status            Verify URLs              Rate: n/total
   Validate evidence       Check screenshots        Flag overdue
   Score quality           Cross-reference          Escalate issues
```

## Deliverable Verification

For each deliverable, Bot C:
1. Checks submission status (pending/submitted/under_review)
2. Counts evidence items and verified evidence
3. Validates evidence quality and relevance
4. Issues pass/fail/inconclusive verdict
5. Records issues found

Verification statuses: `pending`, `verified`, `failed`, `inconclusive`

## Evidence System

The evidence framework (`lib/evidence.ts`) supports multiple evidence types:

| Type | Description |
|------|-------------|
| `url` | Live URL verification |
| `screenshot` | Visual proof capture |
| `video` | Video evidence |
| `analytics` | Platform analytics export |
| `utm_report` | UTM tracking results |
| `promo_code_report` | Promotional code performance |
| `conversion_report` | Conversion tracking data |
| `attendance` | Event attendance records |

Collection methods: `self_reported`, `independently_collected`, `platform_verified`, `manual`

## Compliance Reports

Bot C generates compliance reports per agreement:
- Total deliverables count
- Verified / pending / failed / overdue counts
- Compliance rate (verified ÷ total)
- Issue list with severity ratings

## Dispute Escalation

When Bot C detects issues (`lib/disputes.ts`):

1. **Deliverable failure** → auto-creates dispute of appropriate type
2. **Overdue items** → escalates with deadline tracking
3. **Evidence rejection** → flags for human review
4. **Pattern detection** → multiple failures trigger agreement-level escalation

Dispute types: `missing_deliverable`, `incorrect_creative`, `unauthorized_publication`, `missing_logo`, `incorrect_duration`, `late_execution`, `removed_content`, `inaccurate_metrics`, `rejected_evidence`, `financial`

## Security Constraints

- **Bot C must not approve binding payments** or resolve financial disputes independently without applicable authority.
- **Fund release must not depend solely on AI-generated verification.** Human approval is required before payment milestone release.
- **No fabricated verification**: Every verification carries the evidence source, method, and timestamp. No invented compliance scores.

## UI Components

- Evidence Center (`app/[locale]/evidence/evidence-center.tsx`) — submit and review evidence
- Disputes Center (`app/[locale]/disputes/disputes-center.tsx`) — track and manage disputes
- Creative Approval Center (`app/[locale]/creative/creative-center.tsx`) — review creative submissions

## API Endpoints

- `GET /api/milestones?agreementId=X` — Milestone status
- `GET /api/disputes` — List disputes
- `POST /api/disputes` — Raise or update dispute
- `POST /api/cron/agents` — Trigger verification cycle

## Database Tables

- `campaign_deliverables` — deliverable definitions and status
- `campaign_evidence` — evidence submissions
- `disputes` — dispute records
- `payment_milestones` — milestone tracking
