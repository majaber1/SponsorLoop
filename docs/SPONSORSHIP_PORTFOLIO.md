# Sponsorship Portfolio Management

## Overview

The portfolio system (`lib/portfolio.ts`) enables sponsors to manage budgets across multiple campaigns with allocation tracking, strategy selection, and performance measurement.

## Portfolio Structure

```
┌───────────────────┐
│ Portfolio          │
│ (budget envelope)  │
├───────────────────┤
│ ┌──────────────┐  │
│ │ Allocation 1  │  │  → Opportunity / Agreement
│ ├──────────────┤  │
│ │ Allocation 2  │  │  → Opportunity / Agreement
│ ├──────────────┤  │
│ │ Allocation 3  │  │  → Opportunity / Agreement
│ └──────────────┘  │
└───────────────────┘
```

## Portfolio Types

| Strategy | Description |
|----------|-------------|
| `single` | One campaign, one budget |
| `multi` | Multiple campaigns in one period |
| `annual` | Year-long portfolio planning |
| `quarterly` | Quarter-based budget cycles |
| `monthly` | Monthly allocation refresh |
| `recurring` | Ongoing budget with auto-renewal |

## Allocation Status Flow

```
proposed → reserved → committed → spent
                 ↓              ↓
            cancelled      reallocated
```

- **Proposed** — budget earmarked but not confirmed
- **Reserved** — held pending agreement finalization
- **Committed** — locked to an active agreement
- **Spent** — fully utilized
- **Cancelled** — released back to portfolio
- **Reallocated** — moved to a different opportunity

## Portfolio Summary

The portfolio summary provides:
- Total budget and remaining balance
- Count of allocations by status
- Linked agreements and their values
- Utilization percentage

## UI Implementation

The portfolio dashboard (`app/[locale]/portfolio/portfolio-dashboard.tsx`) displays:
- KPI grid: total budget, allocated, remaining, campaigns
- Allocation list with status pills
- Budget utilization progress bars
- Campaign performance cards

## API Endpoints

- `GET /api/portfolio` — List portfolios or get portfolio with summary
- `POST /api/portfolio` — Create portfolio, allocate funds, cancel allocation

## Integration with Agreements

When an agreement is created (`lib/agreements.ts`), it links to a portfolio allocation:
1. Allocation status moves from `reserved` to `committed`
2. Agreement tracks `allocationId` for budget provenance
3. Payment milestones draw from the committed allocation
4. On agreement completion, allocation moves to `spent`

## Database Tables

- `sponsorship_portfolios` — portfolio envelopes
- `portfolio_allocations` — individual budget allocations
- `campaign_agreements` — linked agreements
