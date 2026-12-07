# Workflow Design

> SponsorLoop — Commercial Pipeline, Deal Lifecycle, and Autonomous Agent Workflows
>
> Last updated: 2026-12-07

---

## 1. Commercial Pipeline Overview

The unified commercial pipeline defines the lifecycle of every sponsorship opportunity from initial discovery through campaign completion and renewal. All acquisition channels (direct customer registration and autonomous AI scouting) feed into the same pipeline.

```mermaid
stateDiagram-v2
    direction LR

    [*] --> Discovered: Bot A / Manual
    Discovered --> Qualified: Scoring + Validation
    Qualified --> Matched: Matching Engine
    Matched --> ProposalPrepared: Bot B / User
    ProposalPrepared --> Contacted: Outreach
    Contacted --> Interested: Response
    Interested --> Negotiating: Terms Discussion
    Negotiating --> ApprovalPending: Final Terms
    ApprovalPending --> AgreementSigned: Both Parties
    AgreementSigned --> CampaignActive: Activation
    CampaignActive --> CampaignCompleted: Delivery + Review
    CampaignCompleted --> Renewal: Re-engagement

    Contacted --> Declined: No Interest
    Interested --> Declined: Withdrew
    Negotiating --> Declined: Failed
    ApprovalPending --> Declined: Rejected
    CampaignActive --> Disputed: Issue Raised

    Renewal --> Matched: New Cycle
```

### Pipeline Stage Definitions

| Stage | Description | Owner | Entry Criteria |
|-------|-------------|-------|----------------|
| Discovered | Lead identified by Bot A, manual entry, or CSV import | System / Operator | Source URL, name, category |
| Qualified | Lead scored, deduplicated, compliance-screened | System / Operator | Qualification score > threshold, no DNC flag |
| Matched | Paired with counterparty by matching engine | System | Match score computed, >= minimum threshold |
| Proposal Prepared | Commercial proposal drafted | Bot B / User | Match selected, terms drafted |
| Contacted | Outreach sent via approved channel | Bot B / Operator | Contact permission verified, message approved |
| Interested | Counterparty responded positively | System | Response received and classified |
| Negotiating | Terms under discussion | Both parties | Interest confirmed |
| Approval Pending | Final terms awaiting sign-off | Both parties | Terms agreed, compliance checks passed |
| Agreement Signed | Contract executed | Both parties | Signatures collected, eligibility gate passed |
| Campaign Active | Campaign running, deliverables in progress | Seller (creator/event) | Agreement signed, campaign activated |
| Campaign Completed | All deliverables submitted and approved | Both parties | Evidence approved, payment settled |
| Renewal | Re-engagement opportunity identified | System / Bot B | Campaign completed, relationship maintained |

---

## 2. Existing Deal Lifecycles

### 2.1 Standard Deal Flow (22 stages)

The full standard deal lifecycle supports enterprise sponsorship contracts with multi-party approval, contract execution, funding, and performance reporting.

```mermaid
stateDiagram-v2
    direction TB

    [*] --> inquiry
    inquiry --> offer_submitted: Buyer submits offer
    offer_submitted --> rights_holder_review: Seller reviews
    rights_holder_review --> negotiation: Seller accepts for discussion
    negotiation --> internal_approval: Buyer sends for approval

    internal_approval --> contract_draft: Approved
    contract_draft --> seller_approved: Seller signs
    seller_approved --> buyer_approved: Buyer signs
    buyer_approved --> signature_pending: Digital signature
    signature_pending --> signed: Signature complete

    signed --> funding_pending: Awaiting payment
    funding_pending --> funded: Payment confirmed

    funded --> activation_planning: Seller plans
    activation_planning --> creative_review: Creative submitted
    creative_review --> live: Approved to go live

    live --> evidence_submitted: Seller submits evidence
    evidence_submitted --> milestone_approved: Buyer approves

    milestone_approved --> settlement_pending: Awaiting settlement
    settlement_pending --> settled: Payment settled

    settled --> performance_reporting: Seller reports
    performance_reporting --> completed: Buyer approves report
```

**Transition rules** (from `lib/deal-transitions.ts`):

| From | To | Permitted Side |
|------|----|----------------|
| inquiry | offer_submitted | buyer |
| offer_submitted | rights_holder_review | seller |
| rights_holder_review | negotiation | seller |
| negotiation | internal_approval | buyer |
| funded | activation_planning | seller |
| activation_planning | creative_review | seller |
| creative_review | live | seller |
| live | evidence_submitted | seller |
| evidence_submitted | milestone_approved | buyer |
| settled | performance_reporting | seller |
| performance_reporting | completed | buyer |

### 2.2 Pilot Deal Flow (5 stages + 2 terminal)

The simplified pilot flow is designed for the initial product launch — livestream sponsorships with a single payout.

```mermaid
stateDiagram-v2
    direction LR

    [*] --> offer: Sponsor sends offer
    offer --> accepted: Creator accepts
    offer --> cancelled: Either party cancels

    accepted --> awaiting_stream: Creator confirms stream
    accepted --> cancelled: Sponsor cancels

    awaiting_stream --> awaiting_evidence_approval: Creator submits recording

    awaiting_evidence_approval --> completed: Sponsor approves
    awaiting_evidence_approval --> awaiting_stream: Sponsor requests correction
```

**Pilot transition rules**:

| From | To | Permitted Side |
|------|----|----------------|
| offer | accepted | seller |
| offer | cancelled | seller or buyer |
| accepted | awaiting_stream | seller |
| accepted | cancelled | buyer |
| awaiting_stream | awaiting_evidence_approval | seller |
| awaiting_evidence_approval | completed | buyer |
| awaiting_evidence_approval | awaiting_stream | buyer (correction request) |

### 2.3 Mapping Between Pipeline and Deal Stages

| Commercial Pipeline Stage | Standard Deal Stage(s) | Pilot Deal Stage(s) |
|---------------------------|----------------------|---------------------|
| Proposal Prepared | inquiry | — |
| Contacted | offer_submitted | offer |
| Interested | rights_holder_review | — |
| Negotiating | negotiation | — |
| Approval Pending | internal_approval, contract_draft, seller_approved, buyer_approved | — |
| Agreement Signed | signature_pending, signed | accepted |
| Campaign Active | funded → live | awaiting_stream |
| Campaign Completed | evidence_submitted → completed | awaiting_evidence_approval → completed |

---

## 3. Growth Scouting Workflow

### 3.1 Lead Lifecycle

```mermaid
stateDiagram-v2
    direction TB

    [*] --> discovered: Bot A / CSV Import / Manual
    discovered --> ready_for_review: Scoring complete
    discovered --> do_not_contact: DNC flagged

    ready_for_review --> approved: Operator approves
    ready_for_review --> declined: Operator declines
    ready_for_review --> do_not_contact: DNC flagged

    approved --> contacted: Outreach sent
    approved --> qualified: Passes qualification

    contacted --> interested: Positive response
    contacted --> declined: No response / declined

    interested --> qualified: Further qualification
    interested --> invited: Invitation sent
    interested --> joined: Registered on platform

    qualified --> invited: Platform invitation
    invited --> joined: Account created
    invited --> declined: Invitation expired

    joined --> paused: Paused by operator
    paused --> joined: Reactivated

    declined --> [*]
    do_not_contact --> [*]
```

### 3.2 Lead Status Definitions

| Status | Description | Allowed Transitions |
|--------|-------------|---------------------|
| discovered | Newly identified, not yet reviewed | ready_for_review, do_not_contact |
| ready_for_review | Scored, awaiting operator decision | approved, declined, do_not_contact |
| contacted | Outreach message sent | interested, declined |
| interested | Responded positively | qualified, invited, joined |
| approved | Operator approved for pipeline | contacted, qualified |
| declined | Rejected or unresponsive | (terminal) |
| do_not_contact | Explicitly excluded | (terminal, operator-only reversal) |
| qualified | Passed all qualification criteria | invited |
| invited | Platform invitation sent | joined, declined |
| joined | Registered on platform | paused |
| paused | Temporarily inactive | joined |
| rejected | Permanently rejected | (terminal) |

### 3.3 Deduplication Strategy

| Lead Side | Dedup Key | Mechanism |
|-----------|-----------|-----------|
| Creator | `canonical_id` (platform-normalized: `yt:channel`, `tt:handle`, `ig:handle`) | Unique index on `growth_leads.canonical_id` |
| Sponsor/Brand | `domain` (normalized from website/profile URL) | Index on `growth_leads.domain` where `side='brand'` |
| Both | Name + platform combination | Application-level check during import |

---

## 4. Outreach Workflow

```mermaid
stateDiagram-v2
    direction LR

    [*] --> draft: Message composed
    draft --> approved: Operator approves
    approved --> sent: Delivered via channel
    sent --> replied: Response received
    sent --> failed: Delivery failed

    replied --> joined: Lead registered
    replied --> declined: Lead declined

    failed --> draft: Retry with edits
```

### Outreach Channels

| Channel | Status | Automation Level |
|---------|--------|-----------------|
| TikTok | Gated (API not connected) | Manual only |
| Email | Ready (via email_outbox) | Semi-automated, approval required |
| WhatsApp | Manual | Manual only |
| LinkedIn | Manual | Manual only |

### Outreach Controls

- **No automatic sending**: All outreach requires human approval before dispatch.
- **DNC enforcement**: System checks `do_not_contact` flag before any outreach attempt.
- **Rate limiting**: Outreach subject to `request_rate_limits` table throttling.
- **Opt-in tracking**: `opted_in` and `opted_in_at` fields on growth_leads.

---

## 5. Verification Workflow

Party verification ensures that organizations and leads meet identity, compliance, and regulatory requirements before campaign activation.

```mermaid
stateDiagram-v2
    direction TB

    [*] --> pending: Check created
    pending --> verified: Evidence reviewed, passed
    pending --> failed: Evidence reviewed, failed
    pending --> not_applicable: Check not relevant

    verified --> needs_recheck: Invalidated
    verified --> expired: Past expiry date

    expired --> pending: New check initiated
    needs_recheck --> pending: Rechecked
    needs_recheck --> verified: Re-verified

    failed --> pending: New evidence submitted
    not_applicable --> [*]
```

### Verification Check Types

| Check Type | Applies To | Description |
|------------|-----------|-------------|
| identity | Both | Confirm identity of person or entity |
| account_control | Creator | Verify control of claimed social account |
| representative_authority | Both | Confirm person can act for the organization |
| commercial_registration | Sponsor | Saudi Commercial Registration (السجل التجاري) |
| business_verification | Sponsor | General business legitimacy check |
| mawthooq_licence | Both | Electronic Advertising Certification (موثوق) |
| mawthooq_applicability | Both | Whether Mawthooq is required for this entity |
| budget_authority | Sponsor | Confirm budget allocation authority |

### Verification Validity

- Each verification has an optional `expires_at` timestamp.
- Expired verifications automatically become `expired` status.
- Invalidation records `invalidated_at` and `invalidation_reason` for audit trail.
- `recheck_date` triggers proactive re-verification reminders.

---

## 6. Campaign Eligibility Gate

The eligibility gate is a release control that blocks campaign activation until all mandatory compliance checks pass. It is wired into the pilot campaign invite route (`app/api/pilot/campaigns/[id]/invite/route.ts`).

```mermaid
stateDiagram-v2
    direction TB

    [*] --> pending: Check registered
    pending --> passed: Reviewed and cleared
    pending --> failed: Reviewed and blocked
    pending --> waived: Explicitly waived by admin

    passed --> needs_recheck: Invalidated
    passed --> expired: Past expiry

    waived --> needs_recheck: Invalidated

    expired --> pending: Re-initiated
    needs_recheck --> pending: Re-reviewed
    needs_recheck --> passed: Re-verified

    failed --> pending: New evidence
```

### Eligibility Check Types

| Check Type | Blocking | Description |
|------------|----------|-------------|
| mawthooq_licence | Yes | Valid Mawthooq certification for electronic advertising |
| product_category | Yes | Product/service category approved for advertising |
| platform_disclosure | Yes | Paid promotion disclosure compliance |
| confirmed_budget | Yes | Budget confirmed and allocated |
| content_usage_rights | Yes | Rights to use content in campaign |
| sponsor_verification | Yes | Sponsor organization verified |
| creator_verification | Yes | Creator identity and account verified |
| representative_authority | Yes | Authorized representative confirmed |

### Release Logic

```
checkCampaignReleasable(campaignId):
  SELECT * FROM campaign_eligibility_checks
  WHERE campaign_id = $1
    AND blocking = true
    AND status NOT IN ('passed', 'waived')

  releasable = (count of blocking unresolved checks == 0)
```

A campaign is **releasable** only when every blocking eligibility check has status `passed` or `waived`. The invite route returns HTTP 403 with the list of blocking reasons if the gate is not satisfied.

---

## 7. Shortlisting Workflow

Shortlisting connects campaigns to candidate creators ranked by fit.

```mermaid
stateDiagram-v2
    direction LR

    [*] --> suggested: AI/operator shortlists
    suggested --> approved: Operator approves
    approved --> contacted: Outreach initiated
    contacted --> accepted: Creator accepts
    contacted --> declined: Creator declines
    suggested --> removed: Operator removes
    approved --> removed: Operator removes
```

### Shortlist Scoring Factors

| Factor | Weight | Source |
|--------|--------|--------|
| Category match | 30% | Lead categories vs campaign categories |
| Language match | 15% | Lead language vs campaign language |
| Budget fit | 25% | Lead rate vs campaign budget |
| Availability | 10% | Lead availability field |
| Compliance (Mawthooq) | 20% | Lead mawthooq_status |

### Missing Evidence Tracking

Each shortlist entry tracks `missing_evidence` — an array of items that must be resolved before the creator can be activated (e.g., "Mawthooq verification", "Creator opt-in", "Availability confirmation").

---

## 8. Bot A — Discovery Workflow

```mermaid
flowchart TB
    A[Scheduled Trigger<br/>Every 6 hours] --> B[Select Discovery Source]
    B --> C[Fetch Public Data]
    C --> D[Extract & Normalize]
    D --> E{Duplicate?}
    E -- Yes --> F[Skip / Merge]
    E -- No --> G[Compliance Screening]
    G --> H{DNC List?}
    H -- Yes --> I[Mark DNC]
    H -- No --> J[Qualification Scoring]
    J --> K[Save as 'discovered']
    K --> L{Score > Threshold?}
    L -- Yes --> M[Promote to 'ready_for_review']
    L -- No --> N[Keep in 'discovered']
    M --> O[Notify Operator]
    O --> P[Pass to Matching Engine]

    style A fill:#e8f5e9
    style I fill:#ffebee
    style M fill:#e3f2fd
```

### Discovery Sources (Approved)

| Source | Type | Automation Level | Status |
|--------|------|-----------------|--------|
| Public websites | Web data | Automated with approval | Planned |
| Event directories | Structured data | Automated | Planned |
| Official exhibition calendars | Structured data | Automated | Planned |
| YouTube | API | Gated (API key required) | Planned |
| TikTok | API | Gated (Business API required) | Planned |
| Public Telegram channels | API | Gated | Planned |
| Approved search APIs | API | Automated | Planned |
| CSV import | Manual upload | Semi-automated | **Existing** |
| Manual entry | Operator input | Manual | **Existing** |

### Bot A Error Handling

| Error | Strategy | Max Retries |
|-------|----------|-------------|
| Source unreachable | Exponential backoff (1m, 5m, 15m, 1h) | 4 |
| Rate limited by source | Respect Retry-After header, backoff | 3 |
| Parse/extraction failure | Log error, skip record, continue batch | 0 (per record) |
| Dedup conflict | Merge metadata, keep existing record | 0 |
| Database write failure | Retry with backoff | 3 |
| Compliance check unavailable | Mark as 'pending', queue for manual review | 0 |

---

## 9. Bot B — Deal-Making Workflow

```mermaid
flowchart TB
    A[Qualified Opportunity<br/>from Bot A or Matching] --> B[Find Suitable Counterparties]
    B --> C[Generate Match Score]
    C --> D{Score >= Threshold?}
    D -- No --> E[Archive / Low Priority]
    D -- Yes --> F[Generate Proposal]
    F --> G[Verify Contact Permission]
    G --> H{Permission OK?}
    H -- No --> I[Queue for Manual Outreach]
    H -- Yes --> J{Authority Limit?}
    J -- Exceeds --> K[Escalate to Operator]
    J -- Within --> L[Submit for Outreach Approval]
    L --> M[Send Communication]
    M --> N[Monitor Response]
    N --> O{Response?}
    O -- Positive --> P[Negotiate within Policy]
    O -- Negative --> Q[Log & Close]
    O -- No Response --> R[Schedule Follow-up]
    R --> S{Max Follow-ups?}
    S -- No --> M
    S -- Yes --> Q
    P --> T[Prepare Final Terms]
    T --> U[Eligibility Gate Check]
    U --> V{Releasable?}
    V -- No --> W[Surface Blocking Reasons]
    V -- Yes --> X[Human Approval]
    X --> Y[Agreement Execution]
    Y --> Z[Campaign Activation]
    Z --> AA[Performance Monitoring]

    style A fill:#e8f5e9
    style K fill:#fff3e0
    style W fill:#ffebee
    style Z fill:#e3f2fd
```

### Bot B Authority Limits (Configurable)

| Parameter | Default | Description |
|-----------|---------|-------------|
| Max proposal amount | 10,000 SAR | Above this, human approval required |
| Max follow-ups per lead | 3 | Before closing as unresponsive |
| Follow-up interval | 48 hours | Minimum time between follow-ups |
| Communication window | 09:00–17:00 AST | Approved sending hours |
| Negotiation discount limit | 15% | Max discount from listed price |
| Auto-approval threshold | None | All deals require human approval initially |

### Bot B Error Handling

| Error | Strategy | Max Retries |
|-------|----------|-------------|
| Match computation failure | Log, retry with backoff | 2 |
| Proposal generation failure | Fallback to template, notify operator | 1 |
| Outreach delivery failure | Retry alternate channel, notify operator | 2 |
| Response classification error | Queue for manual review | 0 |
| Negotiation policy violation | Reject action, escalate to operator | 0 |
| Eligibility gate failure | Surface reasons, block activation | 0 |
| Payment/escrow failure | Notify operator, do not proceed | 0 |

---

## 10. Campaign Execution Workflow

```mermaid
flowchart TB
    subgraph Activation
        A[Agreement Signed] --> B[Campaign Activated]
        B --> C[Deliverables Scheduled]
    end

    subgraph Execution
        C --> D[Content Created]
        D --> E[Creative Review]
        E --> F{Approved?}
        F -- Yes --> G[Go Live]
        F -- No --> D
    end

    subgraph Evidence
        G --> H[Evidence Submitted]
        H --> I[Evidence Review]
        I --> J{Approved?}
        J -- Yes --> K[Milestone Approved]
        J -- No --> L[Correction Requested]
        L --> H
    end

    subgraph Settlement
        K --> M[Performance Report]
        M --> N[Settlement]
        N --> O[Campaign Completed]
    end

    O --> P{Renewal?}
    P -- Yes --> Q[New Matching Cycle]
    P -- No --> R[Archive]
```

---

## 11. Compliance and Human Approval Workflow

```mermaid
flowchart TB
    A[Action Requiring Approval] --> B{Type?}

    B -- Outreach --> C[Operator Reviews Message]
    B -- Deal Terms --> D[Manager Reviews Terms]
    B -- Campaign Activation --> E[Eligibility Gate]
    B -- Payment --> F[Finance Review]
    B -- Contract --> G[Legal Review]

    C --> H{Approved?}
    D --> H
    E --> I{All Checks Passed?}
    F --> H
    G --> H

    H -- Yes --> J[Action Executed]
    H -- No --> K[Returned with Reason]
    I -- Yes --> J
    I -- No --> L[Blocking Reasons Surfaced]

    J --> M[Audit Log Entry]
    K --> M
    L --> M
```

### Audit Trail

Every significant action is recorded in the `audit_log` table:

| Field | Description |
|-------|-------------|
| user_id | Actor who performed the action |
| organization_id | Organization context |
| action | Action type (create, update, delete, approve, reject, etc.) |
| entity_type | What was acted upon (deal, campaign, lead, verification, etc.) |
| entity_id | ID of the entity |
| before_state | JSON snapshot before change |
| after_state | JSON snapshot after change |
| created_at | Timestamp |

---

## 12. Error Handling and Retry Strategies

### General Retry Policy

```
Base delay: 1 second
Multiplier: 2x (exponential backoff)
Max retries: 3 (configurable per operation)
Max delay: 5 minutes
Jitter: ±20% randomization

Retry schedule: 1s → 2s → 4s (with jitter)
```

### Idempotency

| Operation | Idempotency Key | Strategy |
|-----------|----------------|----------|
| Lead creation | canonical_id or domain | UNIQUE constraint, ON CONFLICT skip |
| Outreach send | outreach record ID | Status check before retry |
| Deal stage transition | deal_id + target_stage | Transition guard function |
| Eligibility check creation | campaign_id + check_type | Upsert |
| Shortlist entry | campaign_id + creator_lead_id | UNIQUE constraint, ON CONFLICT update |
| Payment record | deal_id + milestone | Idempotency key on external reference |

### Circuit Breaker Pattern (Planned)

For external API integrations:
- **Closed** (normal): Requests pass through
- **Open** (failure threshold exceeded): Requests fail fast for cooldown period
- **Half-open** (cooldown expired): Single test request to check recovery

### Dead Letter Queue (Planned)

Failed jobs that exhaust retries are moved to a dead letter table for manual inspection:

```sql
-- Planned: agent_dead_letters
CREATE TABLE agent_dead_letters (
  id uuid PRIMARY KEY,
  job_type text NOT NULL,
  payload jsonb NOT NULL,
  error_message text NOT NULL,
  retry_count integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolution text
);
```

---

## Appendix: State Machine Summary

| Entity | States | Terminal States |
|--------|--------|-----------------|
| Growth Lead | 12 states | declined, do_not_contact, rejected |
| Outreach | 7 states | joined, declined, failed |
| Standard Deal | 22 stages | completed |
| Pilot Deal | 7 stages | completed, disputed, cancelled |
| Party Verification | 6 states | not_applicable |
| Eligibility Check | 6 states | — (all can transition) |
| Shortlist Entry | 6 states | declined, removed |
| Campaign | 4 states | archived |
| Invitation | 4 states | expired |
| Application | 4 states | withdrawn |
