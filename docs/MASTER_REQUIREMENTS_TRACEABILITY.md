# Master Requirements Traceability Matrix

> Last updated: 2026-12-08

## Status Legend

- **Implemented** — Code exists, type-checks, and covers the requirement
- **Partial** — Core logic exists but external integrations or full UI not yet wired
- **Planned** — Architecture defined, implementation pending

---

## 1. Agent System

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-001 | Bot A: Autonomous prospect discovery | `lib/bot-a-scout.ts` (331 lines) | Implemented | Discovers sponsors, creators, events, exhibitions, podcasts |
| REQ-002 | Bot A: Qualification scoring (0–100) | `lib/bot-a-scout.ts` | Implemented | Score ≥ 60 qualifies prospect |
| REQ-003 | Bot A: Multiple discovery sources | `lib/bot-a-scout.ts` | Partial | brave_search and youtube_data require API keys; csv_import, manual, referral work |
| REQ-004 | Bot B: Proposal preparation | `lib/bot-b-dealmaker.ts` (367 lines) | Implemented | Drafts proposals with deliverables, timeline, USPs |
| REQ-005 | Bot B: Negotiation management | `lib/bot-b-dealmaker.ts` | Implemented | Tracks offers, counter-offers, concessions, deadlines |
| REQ-006 | Bot B: Authority limits enforcement | `lib/bot-b-dealmaker.ts` | Implemented | Max 500K SAR, 15% discount, human approval above 100K |
| REQ-007 | Bot C: Deliverable verification | `lib/bot-c-assurance.ts` (308 lines) | Implemented | Verifies evidence, scores quality, flags issues |
| REQ-008 | Bot C: Compliance reporting | `lib/bot-c-assurance.ts` | Implemented | Per-agreement compliance rate with issue breakdown |
| REQ-009 | Bot C: Dispute auto-escalation | `lib/bot-c-assurance.ts`, `lib/disputes.ts` | Implemented | Overdue/failed deliverables create disputes |
| REQ-010 | Business Orchestrator | `lib/orchestrator.ts` (257 lines) | Implemented | Emergency stop, budget limits, task priorities, agent coordination |
| REQ-011 | Agent execution runtime | `lib/agent-executor.ts`, `lib/agent-runtime.ts` | Implemented | Job queue, run recording, budget tracking |
| REQ-012 | Agent cron trigger | `app/api/cron/agents/route.ts` | Implemented | Vercel cron endpoint for periodic agent execution |

## 2. Consent & Governance

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-020 | Consent gateway with 10 consent types | `lib/consent.ts` (252 lines) | Implemented | ToS, privacy, marketing, email, WhatsApp, profile publication, brand/logo usage, campaign, contract |
| REQ-021 | Publication approval gate | `lib/consent.ts` | Implemented | Profiles private until explicit approval recorded |
| REQ-022 | Consent withdrawal tracking | `lib/consent.ts` | Implemented | Withdrawal recorded, original grant preserved for audit |
| REQ-023 | Do-Not-Contact registry | `lib/communication.ts` | Implemented | DNC check before every outbound message |
| REQ-024 | Communication consent verification | `lib/communication.ts` (217 lines) | Implemented | `checkSendEligibility()` validates consent + DNC + channel |
| REQ-025 | PDPL compliance framework | `app/[locale]/compliance/page.tsx` | Partial | UI shows compliance posture; automated DSR handling planned |
| REQ-026 | Audit trail for consent changes | `lib/consent.ts` | Implemented | Immutable consent records with timestamps and actor IDs |

## 3. Portfolio & Budget Management

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-030 | Multi-campaign portfolio management | `lib/portfolio.ts` (235 lines) | Implemented | 6 strategy types: single, multi, annual, quarterly, monthly, recurring |
| REQ-031 | Budget allocation tracking | `lib/portfolio.ts` | Implemented | Allocation lifecycle: proposed → reserved → committed → spent |
| REQ-032 | Portfolio summary with utilization | `lib/portfolio.ts` | Implemented | Total, remaining, allocation counts by status |
| REQ-033 | Portfolio API | `app/api/portfolio/route.ts` | Implemented | GET list/detail, POST create/allocate/cancel |
| REQ-034 | Portfolio dashboard UI | `app/[locale]/portfolio/portfolio-dashboard.tsx` | Implemented | KPI grid, allocation list, budget visualization |

## 4. Agreement & Deal Management

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-040 | Agreement lifecycle management | `lib/agreements.ts` (233 lines) | Implemented | draft → pending → active → completed/cancelled/disputed |
| REQ-041 | Deliverable tracking per agreement | `lib/agreements.ts` | Implemented | Deliverable status: pending through accepted/disputed |
| REQ-042 | Dual-party acceptance | `lib/agreements.ts` | Implemented | Separate sponsor and creator acceptance tracking |
| REQ-043 | Pipeline CRM with 12 stages | `lib/prospect-crm.ts` (247 lines), `lib/pipeline.ts` | Implemented | discovered through renewal |
| REQ-044 | Agreement API | `app/api/agreements/route.ts` | Implemented | GET list/detail, POST create/accept/add_deliverable |

## 5. Campaign Assurance

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-050 | Evidence submission and tracking | `lib/evidence.ts` (138 lines) | Implemented | 12 evidence types, 4 collection methods |
| REQ-051 | Evidence verification workflow | `lib/evidence.ts` | Implemented | pending → verified/rejected/disputed/manual_review |
| REQ-052 | Creative approval workflow | `lib/creative-approval.ts` (154 lines) | Implemented | Submission, review, revision, approval chain |
| REQ-053 | Dispute management | `lib/disputes.ts` (123 lines) | Implemented | 10 dispute types, 6 status levels |
| REQ-054 | Evidence Center UI | `app/[locale]/evidence/evidence-center.tsx` | Implemented | Submit, review, filter evidence |
| REQ-055 | Creative Approval Center UI | `app/[locale]/creative/creative-center.tsx` | Implemented | Submission queue, review workflow |
| REQ-056 | Disputes Center UI | `app/[locale]/disputes/disputes-center.tsx` | Implemented | KPI grid, status filters, resolution display |

## 6. Financial Model

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-060 | Milestone-based payment tracking | `lib/payment-milestones.ts` (184 lines) | Implemented | 6 statuses: pending → eligible → approved → paid |
| REQ-061 | Human approval for fund release | `lib/payment-milestones.ts` | Implemented | Bot C flags eligible; human approves |
| REQ-062 | Milestone summary aggregation | `lib/payment-milestones.ts` | Implemented | Total, pending, eligible, approved, paid, disputed |
| REQ-063 | Milestones API | `app/api/milestones/route.ts` | Implemented | GET with agreementId filter |
| REQ-064 | Pricing page | `app/[locale]/pricing/page.tsx` | Implemented | Plan comparison with feature breakdown |

## 7. User Interface

| Req ID | Requirement | File(s) | Status | Notes |
|--------|-------------|---------|--------|-------|
| REQ-070 | Bilingual support (ar/en) | `lib/i18n.ts`, all pages | Implemented | RTL Arabic, LTR English with locale routing |
| REQ-071 | Sponsor dashboard with real API data | `app/[locale]/dashboard/sponsor/sponsor-dashboard.tsx` | Implemented | KPIs, pipeline summary, agreements, AI recommendations |
| REQ-072 | Creator dashboard with real API data | `app/[locale]/dashboard/creator/creator-dashboard.tsx` | Implemented | Proposals, earnings, agreement listing |
| REQ-073 | Marketplace with pipeline integration | `app/[locale]/marketplace/page.tsx` | Implemented | Active deal count from pipeline summary |
| REQ-074 | Sponsor registration flow | `app/[locale]/auth/register/sponsor/` | Implemented | Multi-step form with organization details |
| REQ-075 | Creator registration flow | `app/[locale]/auth/register/creator/` | Implemented | Multi-step form with portfolio details |
| REQ-076 | Admin control center | `app/[locale]/admin/control/page.tsx` | Implemented | Agent status, emergency stop, orchestrator controls |
| REQ-077 | Mobile-responsive design | `app/globals.css` | Implemented | Breakpoints at 1020px, 720px, 430px |
| REQ-078 | Premium Saudi-market identity | `app/globals.css` | Implemented | Dark hero, warm palette, Inter + IBM Plex Sans Arabic |

## 8. Security & Mandatory Constraints

| Req ID | Requirement | Status | Enforcement |
|--------|-------------|--------|-------------|
| SEC-001 | No fabricated data in production | Implemented | Every metric carries source and `fetched_at` timestamp |
| SEC-002 | No scraping or automated outbound messaging | Implemented | Platform data only through official APIs with owner's OAuth |
| SEC-003 | Discovered profiles private until publication | Implemented | `publication_approvals` table gates public visibility |
| SEC-004 | Customers never required to operate AI agents | Implemented | Agents run autonomously via cron; orchestrator manages lifecycle |
| SEC-005 | Bot B: no unauthorized financial/contractual commitments | Implemented | Authority limits + `requiresHumanApproval` flag |
| SEC-006 | Bot C: no autonomous payment approval | Implemented | Bot C sets `eligible`; only humans can `approve` |
| SEC-007 | Fund release not solely AI-dependent | Implemented | Human approval required for milestone payment release |
| SEC-008 | Communication disabled until controls confirmed | Implemented | Messages queued but not delivered without channel credentials |
| SEC-009 | Honesty about integrations | Implemented | Payment, escrow, e-signature shown as not yet configured |
| SEC-010 | No secrets in commits or public resources | Enforced | Environment variables for all secrets; no hardcoded credentials |

## 9. Database Schema

| Req ID | Requirement | File | Status |
|--------|-------------|------|--------|
| DB-001 | 18-table commercial platform schema | `sql/migrations/011_commercial_platform.sql` | Implemented |
| DB-002 | Revocable JWT session management | `lib/session.ts` | Implemented |
| DB-003 | Migration history (001–011) | `sql/migrations/` | Implemented |

## 10. External Integrations (Planned)

| Req ID | Requirement | Status | Notes |
|--------|-------------|--------|-------|
| INT-001 | Brave Search API for discovery | Planned | Requires API key configuration |
| INT-002 | YouTube Data API for creator discovery | Planned | Requires API key + OAuth |
| INT-003 | SendGrid/email for outbound comms | Planned | Communication gateway ready, provider not configured |
| INT-004 | WhatsApp Business API | Planned | Channel defined, integration not configured |
| INT-005 | Payment gateway (escrow) | Planned | Milestone tracking ready, gateway not integrated |
| INT-006 | E-signature integration | Planned | Agreement acceptance tracked, digital signatures not integrated |

---

## Summary

| Category | Implemented | Partial | Planned | Total |
|----------|------------|---------|---------|-------|
| Agent System | 10 | 1 | 0 | 12 |
| Consent & Governance | 6 | 1 | 0 | 7 |
| Portfolio | 5 | 0 | 0 | 5 |
| Agreements | 5 | 0 | 0 | 5 |
| Campaign Assurance | 7 | 0 | 0 | 7 |
| Financial Model | 5 | 0 | 0 | 5 |
| UI | 9 | 0 | 0 | 9 |
| Security | 10 | 0 | 0 | 10 |
| Database | 3 | 0 | 0 | 3 |
| Integrations | 0 | 0 | 6 | 6 |
| **Total** | **60** | **2** | **6** | **69** |
