# SponsorLoop — Business Model

> Last updated: 2026-12-07

## 1. Value Proposition

SponsorLoop is a two-sided sponsorship marketplace purpose-built for the Saudi and GCC markets. It connects **sponsors** (brands, agencies, advertisers) with **opportunity owners** (content creators, influencers, event organizers, exhibition organizers, podcasts, websites, digital publishers) through both self-service and AI-powered acquisition channels.

The platform eliminates the fragmented, relationship-dependent sponsorship process by providing structured discovery, matching, compliance, negotiation, and performance measurement — all in one place.

---

## 2. Market Segments

| Segment | Role | Examples |
|---------|------|----------|
| Brands & Advertisers | Sponsor | Deraah Perfumes, AWS, Saudia Ice Cream |
| Agencies | Sponsor (on behalf of clients) | Media buying agencies, PR firms |
| Content Creators | Opportunity Owner | TikTok streamers, YouTube creators |
| Influencers | Opportunity Owner | Social media personalities |
| Event Organizers | Opportunity Owner | Conferences, meetups, hackathons |
| Exhibition Organizers | Opportunity Owner | Trade shows, commercial fairs (e.g. Bakers Forum) |
| Podcasts | Opportunity Owner | Technology, lifestyle, business podcasts |
| Websites & Publishers | Opportunity Owner | News sites, blogs, digital magazines |

---

## 3. Acquisition Channels

### Channel A — Direct Customer Acquisition [PARTIALLY EXISTING]

Self-service flow where either side independently discovers and uses the platform:

1. Visit public website → [EXISTING: homepage, marketplace, pricing pages]
2. Register an account → [EXISTING: sign-up with org creation]
3. Select account type → [EXISTING: org_type enum — brand, rights_holder, creator, agency, community, media, other]
4. Complete profile → [EXISTING: organization + user profile]
5. Submit verification documents → [EXISTING: verification_checks table, admin verify API]
6. Create sponsorship requests or opportunities → [EXISTING: opportunities, campaigns, requests]
7. Discover counterparties → [EXISTING: marketplace with search/filters]
8. Receive AI-powered recommendations → [EXISTING: matching engine with weighted scoring]
9. Negotiate proposals → [EXISTING: deal room with proposals, messages, stage transitions]
10. Approve deals → [EXISTING: deal stage pipeline]
11. Track campaign performance → [EXISTING: measurement_events, deliverables tracker]

**Gap**: The public website lacks premium visual design, dedicated landing pages for each segment (For Brands, For Creators, Events & Exhibitions), and strong conversion-oriented CTAs. Verification is admin-only rather than self-service document upload.

### Channel B — Autonomous AI Acquisition [PARTIALLY EXISTING]

Background AI agents discover, qualify, and engage prospects:

1. **Bot A — Opportunity Scout** → [PARTIALLY EXISTING: growth_leads table, scouting API, lead CRUD, CSV import, deduplication]
2. **Bot B — Deal Maker** → [MISSING: no autonomous outreach, proposal generation, or negotiation agent]
3. Qualified leads enter shared pipeline → [EXISTING: growth_leads → growth_outreach flow]
4. Matching engine pairs leads with opportunities → [EXISTING: matching.ts, shortlisting in scouting.ts]
5. Human approval gates → [EXISTING: eligibility checks, campaign release gate]

**Gap**: No persistent agent runtime. Agents exist as API endpoints but lack scheduled execution, event-driven triggers, job queues, or autonomous decision-making. Bot B does not exist.

---

## 4. Revenue Model [MISSING]

### 4.1 Platform Commission

| Deal Size | Commission Rate | Notes |
|-----------|----------------|-------|
| < 10,000 SAR | 15% | Micro-sponsorships |
| 10,000–50,000 SAR | 12% | Standard campaigns |
| 50,000–200,000 SAR | 10% | Premium campaigns |
| > 200,000 SAR | 8% (negotiable) | Enterprise deals |

Commission is split: charged to the sponsor as a platform fee, with optional creator-side listing fee.

### 4.2 Premium Subscriptions

| Tier | Price (SAR/mo) | Features |
|------|---------------|----------|
| Free | 0 | Basic listing, 3 proposals/month |
| Professional | 299 | Unlimited proposals, AI recommendations, priority matching |
| Enterprise | 999 | Dedicated account manager, API access, custom reports, white-label |

### 4.3 Featured Listings

- Sponsored placement in marketplace search results
- Homepage featured opportunity slots
- Category page top placement
- Price: 50–500 SAR per listing period

### 4.4 Additional Revenue Streams

- **Verification services**: Expedited Mawthooq and commercial registration verification
- **Analytics reports**: Detailed market intelligence and benchmarking
- **API access**: Third-party integrations for agencies

**Implementation status**: All revenue model components are [MISSING]. No payment gateway, subscription engine, or billing system exists in the current codebase.

---

## 5. Entity Model

### Existing Entities

| Entity | Table | Status |
|--------|-------|--------|
| Organization | `organizations` | [EXISTING] — brands, rights holders, creators, agencies |
| User | `users` | [EXISTING] — email/password auth with locale |
| Membership | `memberships` | [EXISTING] — links users to orgs with roles |
| Opportunity | `opportunities` | [EXISTING] — sponsorship listings with 11 categories |
| Inventory Package | `inventory_packages` | [EXISTING] — pricing tiers per opportunity |
| Campaign | `campaigns` | [EXISTING] — sponsor's campaign with budget and objectives |
| Match | `matches` | [EXISTING] — campaign-to-opportunity score |
| Deal | `deals` | [EXISTING] — 22-stage pipeline from inquiry to completed |
| Proposal | `proposals` | [EXISTING] — versioned deal proposals |
| Deal Event | `deal_events` | [EXISTING] — audit trail for deal state changes |
| Measurement Event | `measurement_events` | [EXISTING] — campaign performance metrics |
| Growth Lead | `growth_leads` | [EXISTING] — scouted prospects (both sides) |
| Growth Outreach | `growth_outreach` | [EXISTING] — outreach messages to leads |
| Party Verification | `party_verifications` | [EXISTING] — identity, Mawthooq, commercial reg checks |
| Eligibility Check | `campaign_eligibility_checks` | [EXISTING] — campaign release gate |
| Campaign Shortlist | `campaign_shortlists` | [EXISTING] — scored creator candidates per campaign |
| Notification | `notifications` | [EXISTING] — in-app notifications |
| Verification Check | `verification_checks` | [EXISTING] — org-level verification |
| Audit Log | `audit_log` | [EXISTING] — full action audit trail |

### Missing Entities

| Entity | Purpose | Status |
|--------|---------|--------|
| Payment | Track payments, escrow, settlements | [MISSING] |
| Invoice | Generated billing documents | [MISSING] |
| Subscription | User/org subscription tier management | [MISSING] |
| Featured Listing | Paid placement boost for opportunities | [MISSING] |
| Agent Job | Persistent agent execution state | [MISSING] |
| Agent Task Queue | Queued work items for Bot A / Bot B | [MISSING] |
| Communication Template | Reusable outreach message templates | [MISSING] |
| Media Kit | Creator's promotional materials | [MISSING] |
| Agreement | Signed sponsorship contracts | [MISSING] |
| Calendar Event | Campaign execution timeline | [MISSING] |

---

## 6. Overall Business Architecture

```mermaid
graph TB
    subgraph "Public Website"
        PW[Landing Pages]
        REG[Registration]
        MKT[Marketplace]
        PRICING[Pricing]
    end

    subgraph "Channel A — Direct Acquisition"
        SA[Sponsor Sign-Up] --> SORG[Create Organization]
        SORG --> SVERIFY[Submit Verification]
        SVERIFY --> SCMP[Create Campaign]
        SCMP --> MATCH[AI Matching]

        CA[Creator Sign-Up] --> CORG[Create Organization]
        CORG --> COVERIFY[Submit Verification]
        COVERIFY --> COPP[Publish Opportunity]
        COPP --> MATCH
    end

    subgraph "Channel B — AI Acquisition"
        BOTA[Bot A: Opportunity Scout]
        BOTA --> DISC[Discovery Sources]
        DISC --> NORM[Normalize & Deduplicate]
        NORM --> QUALIFY[Qualify & Score]
        QUALIFY --> LEADS[(growth_leads)]

        BOTB[Bot B: Deal Maker]
        LEADS --> BOTB
        BOTB --> PROPOSAL[Generate Proposals]
        PROPOSAL --> OUTREACH[Authorized Outreach]
        OUTREACH --> NEGOTIATE[Negotiate]
    end

    subgraph "Commercial Engine"
        MATCH --> DEALS[(Deals Pipeline)]
        NEGOTIATE --> DEALS
        DEALS --> COMPLIANCE[Compliance Gate]
        COMPLIANCE --> APPROVAL[Human Approval]
        APPROVAL --> CONTRACT[Agreement]
        CONTRACT --> PAYMENT[Payment & Escrow]
        PAYMENT --> ACTIVATE[Campaign Activation]
        ACTIVATE --> MEASURE[Performance Measurement]
        MEASURE --> SETTLE[Settlement]
        SETTLE --> REPORT[Reporting & ROI]
    end

    subgraph "Platform Revenue"
        PAYMENT --> FEE[Platform Commission]
        SUB[Subscriptions] --> REVENUE[Revenue]
        FEAT[Featured Listings] --> REVENUE
        FEE --> REVENUE
    end

    subgraph "Infrastructure"
        DB[(PostgreSQL)]
        AUTH[JWT Sessions]
        AUDIT[Audit Log]
        NOTIF[Notifications]
        QUEUE[Job Queue]
        SCHED[Scheduler]
    end

    PW --> SA
    PW --> CA
    DEALS --> DB
    LEADS --> DB
    AUTH --> DB
    AUDIT --> DB
    BOTA --> SCHED
    BOTB --> SCHED

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545
    classDef partial fill:#fff3cd,stroke:#ffc107

    class SA,CA,SORG,CORG,SVERIFY,COVERIFY,SCMP,COPP,MATCH,DEALS,COMPLIANCE,AUDIT,NOTIF,AUTH,DB,LEADS,NORM,QUALIFY existing
    class PAYMENT,CONTRACT,SETTLE,FEE,SUB,FEAT,REVENUE,QUEUE,SCHED,PROPOSAL,OUTREACH,NEGOTIATE,BOTB missing
    class PW,REG,MKT,PRICING,BOTA,DISC,MEASURE,REPORT,ACTIVATE,APPROVAL partial
```

**Legend**: Green = [EXISTING], Red = [MISSING], Yellow = [PARTIALLY EXISTING]

---

## 7. Competitive Positioning

SponsorLoop differentiates through:

1. **Saudi-first compliance**: Built-in Mawthooq verification, PDPL compliance, Ministry of Commerce commercial registration checks
2. **Bilingual (AR/EN)**: Full RTL Arabic support alongside English
3. **AI-powered matching**: Weighted multi-factor scoring (audience, objective, budget, geography, trust, performance, availability, brand safety)
4. **Autonomous agents**: Bot A for discovery, Bot B for deal-making — reducing manual sales effort
5. **Structured deal pipeline**: 22-stage deal lifecycle with audit trails, not ad-hoc email threads
6. **Eligibility gate**: Campaign release requires passing compliance checks before activation

---

## 8. Key Metrics

| Metric | Definition | Current Source |
|--------|-----------|----------------|
| GMV | Total deal value transacted | `deals.agreed_amount` [EXISTING] |
| Take Rate | Platform commission / GMV | [MISSING] |
| Active Listings | Published opportunities | `opportunities WHERE status='published'` [EXISTING] |
| Active Campaigns | Campaigns in progress | `campaigns WHERE status IN ('active','live')` [EXISTING] |
| Deal Conversion | Deals completed / deals started | `deal_events` [EXISTING] |
| Discovery Rate | Leads discovered per period | `growth_leads.created_at` [EXISTING] |
| Qualification Rate | Leads qualified / discovered | `growth_leads.status` [EXISTING] |
| Match Quality | Average match score for accepted deals | `matches.score` [EXISTING] |
| Time to Deal | Average days from inquiry to signed | `deal_events` timestamps [EXISTING] |
| NPS | Net promoter score from reviews | `reviews.rating` [EXISTING] |

---

## 9. Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Payment integration delays | No revenue collection | Start with manual invoicing, integrate payment gateway iteratively |
| Mawthooq verification unavailable | Compliance gap | Manual verification workflow with admin approval gate |
| Low initial supply | Empty marketplace | Seed with showcase entities, Bot A discovery |
| Regulatory changes | Feature invalidation | Modular compliance layer, `REGULATORY_SOURCES_REVIEWED` registry |
| AI agent misbehavior | Reputational damage | Human approval gates, configurable authority limits, audit trails |
| Data protection (PDPL) | Legal liability | Opt-in tracking, lawful basis checks, DNC enforcement |
