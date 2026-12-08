# Financial Model

## Overview

SponsorLoop's financial system (`lib/payment-milestones.ts`) implements milestone-based payments tied to verified deliverable completion. The model ensures financial transparency with no hidden commissions.

## Payment Milestone Flow

```
pending → eligible → approved → paid
    ↓                    ↓
 cancelled           disputed
```

1. **Pending** — milestone defined in agreement, not yet triggered
2. **Eligible** — trigger condition met (deliverables verified), awaiting human approval
3. **Approved** — human has approved the payment release
4. **Paid** — payment executed with reference recorded
5. **Disputed** — payment contested, routed to dispute resolution
6. **Cancelled** — milestone voided (agreement change or cancellation)

## Milestone Structure

Each payment milestone includes:
- Agreement reference
- Title and description
- Amount, currency, percentage of total
- Sequence order (payment schedule)
- Trigger condition (what must be verified)
- Linked deliverable IDs
- Approval trail (who approved, when)
- Payment reference (external payment system ID)

## Milestone Summary

The summary aggregates:
- Total agreement value
- Pending, eligible, approved, paid amounts
- Disputed amount
- Remaining balance

## Human Approval Requirement

**Fund release must not depend solely on AI-generated verification.**

The payment flow requires:
1. Bot C verifies deliverables → milestone becomes `eligible`
2. Human reviews verification → approves milestone
3. Payment is processed externally → status set to `paid` with reference

Bot C can flag a milestone as eligible but cannot approve or execute payments.

## Fee Structure

The pricing model (displayed at `app/[locale]/pricing/page.tsx`):
- Clear pricing tiers with feature comparison
- No hidden commissions
- Transaction-based fees disclosed upfront
- Enterprise custom pricing available

## Escrow Concept

The system is designed for future escrow integration:
- Portfolio allocations serve as budget reservations
- Milestone-based release ensures payment is tied to delivery
- Evidence verification gates fund eligibility
- Dispute resolution freezes related payments

**Honesty about integrations**: Payment processing, escrow, and e-signature integrations are not yet configured. The system tracks milestones and approvals but does not execute actual financial transactions until payment gateway integration is completed and verified.

## Security Constraints

- No autonomous fund release by any bot
- Human approval required for every payment milestone
- Financial transparency: clear pricing, no hidden fees
- Audit trail for all financial state changes
- Dispute mechanism for contested payments

## Database Tables

- `payment_milestones` — milestone definitions and status
- `campaign_agreements` — agreement values and terms
- `portfolio_allocations` — budget reservations
- `disputes` — financial dispute tracking

## API Endpoints

- `GET /api/milestones?agreementId=X` — List milestones with summary
- `GET /api/agreements` — Agreement details with financial terms
- `GET /api/portfolio` — Portfolio budget tracking
