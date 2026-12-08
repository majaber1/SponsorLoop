# SponsorLoop — Product Experience Design

> Last updated: 2026-12-07

## 1. Page Inventory

### Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ | Exists and functional |
| 🔶 | Partially built |
| ❌ | Needs building |

### Public Pages

| Page | Route | Status | Notes |
|------|-------|--------|-------|
| Home | `/[locale]` | ✅ | Hero + opportunity grid + how-it-works. Needs premium redesign. |
| Marketplace | `/[locale]/marketplace` | ✅ | Search, filters, category tabs, grid/list toggle. |
| Pricing | `/[locale]/pricing` | ✅ | 3-tier pricing grid with fee note. |
| Login | `/[locale]/auth/sign-in` | ✅ | Auth card with session management. |
| Register | `/[locale]/auth/sign-up` | ✅ | Account creation with org type selection. |
| Opportunity Detail | `/[locale]/opportunities/[id]` | ✅ | Full detail with booking card. |
| Compare | `/[locale]/compare` | ✅ | Side-by-side opportunity comparison. |
| Insights | `/[locale]/insights` | ✅ | Market intelligence with charts. |
| Compliance | `/[locale]/compliance` | ✅ | Trust & compliance overview. |
| Explore Sponsors | — | ❌ | Sponsor directory for opportunity owners. |
| Explore Opportunities | — | 🔶 | Marketplace serves this but needs dedicated landing. |
| Creators & Influencers | — | ❌ | Category landing page. |
| Events & Exhibitions | — | ❌ | Category landing page. |
| How It Works | `/[locale]#how-it-works` | 🔶 | Inline section on homepage, not standalone. |
| For Brands | — | ❌ | Value proposition landing page. |
| For Creators | — | ❌ | Value proposition landing page. |

### Authenticated Pages

| Page | Route | Status | Role |
|------|-------|--------|------|
| Dashboard (Sponsor) | `/[locale]/dashboard` | ✅ | advertiser |
| Dashboard (Owner) | `/[locale]/dashboard/owner` | ✅ | owner |
| Deals Board | `/[locale]/deals` | ✅ | all |
| Deal Room | `/[locale]/deals/[id]` | ✅ | all |
| Campaigns | `/[locale]/pilot/campaigns` | ✅ | advertiser |
| Campaign Detail | `/[locale]/pilot/campaigns/[id]` | ✅ | advertiser |
| Create Campaign | `/[locale]/pilot/campaigns/new` | ✅ | advertiser |
| Create Campaign (Standard) | `/[locale]/campaigns/new` | ✅ | advertiser |
| Pilot Deals | `/[locale]/pilot/deals` | ✅ | all |
| Pilot Deal Room | `/[locale]/pilot/deals/[id]` | ✅ | all |
| AI Planner | `/[locale]/planner` | ✅ | all |
| Analytics | `/[locale]/analytics` | ✅ | all |
| Requests | `/[locale]/requests` | ✅ | all |
| Create Request | `/[locale]/requests/new` | ✅ | all |
| Create Opportunity | `/[locale]/opportunities/new` | ✅ | owner |

### Admin Pages

| Page | Route | Status |
|------|-------|--------|
| Admin Home | `/[locale]/admin` | ✅ |
| Growth Console | `/[locale]/admin/growth` | ✅ |

---

## 2. Primary Calls to Action

| CTA | Target | Current State |
|-----|--------|---------------|
| Find a Sponsor | `/auth/sign-up?start=opportunity` → owner signup | ✅ Home hero |
| Become a Sponsor / I Want to Sponsor | `/auth/sign-up?start=campaign` → sponsor signup | ✅ Home hero |
| Discover Opportunities | `/marketplace` | 🔶 Linked from nav, needs prominent CTA |
| Launch a Campaign | `/campaigns/new` or `/pilot/campaigns/new` | ✅ Dashboard action |
| Join SponsorLoop | `/auth/sign-up` | 🔶 Needs CTA banner on public pages |

---

## 3. Sponsor Dashboard

### Current State (✅ Existing)

The sponsor dashboard at `/[locale]/dashboard` includes:
- KPI grid (4 cards): total deals, active campaigns, total reach, conversion rate
- Deal board with stage pipeline
- Quick actions panel

### Required Sections

#### Financial Performance ❌
- Total sponsorship budget
- Total amount invested
- Remaining budget
- Attributed revenue (needs measurement events)
- ROAS (Return on Ad Spend)
- Profit-based ROI (only when cost data available)
- Cost per acquisition / Cost per lead
- Platform fees

#### Campaign Performance 🔶
- Active / completed campaigns (partially in KPI grid)
- Deliverables tracking (deliverables-tracker component exists)
- Impressions, reach, engagement (measurement_events table exists but no frontend)
- Click-through rate, leads, conversions
- Promo code performance
- UTM-based attribution
- Audience demographics

#### AI Commercial Recommendations ❌
- Recommended new sponsorships
- Expected budget and predicted impact
- Match score
- Renewal opportunities
- Budget optimization suggestions

#### Campaign-Level Reporting ❌
- Per-campaign: invested amount, agreement, deliverables, results, revenue, performance vs targets
- Evidence and data sources with timestamps
- Charts, comparisons, trends
- Downloadable reports

---

## 4. Creator & Opportunity Owner Dashboard

### Current State (✅ Partial)

The owner dashboard at `/[locale]/dashboard/owner` includes:
- Opportunity inventory list
- Basic metrics per opportunity
- Quick actions

### Required Features

| Feature | Status |
|---------|--------|
| Profile management | 🔶 Basic org profile via sign-up |
| Media kit | ❌ |
| Audience metrics | 🔶 Static estimated_reach on opportunities |
| Sponsorship packages | ✅ inventory_packages table and UI |
| Sponsorship requests | ✅ Requests page |
| Incoming proposals | 🔶 Deals board shows incoming |
| Recommended sponsors | ❌ |
| Negotiation workspace | ✅ Deal room with messaging |
| Agreements | 🔶 Deal stage tracks but no document management |
| Campaign deliverables | ✅ Deliverables tracker component |
| Calendar | ❌ |
| Earnings | ❌ |
| Outstanding payments | ❌ |
| Completed sponsorships | 🔶 Deal board filtered by stage |
| Performance history | ❌ |

### Package Creation

The `inventory_packages` table supports:
- Package name (AR/EN)
- Price and currency
- Quantity
- Entitlements (JSON)
- Status

**Missing fields**: description, availability windows, audience reach estimate, campaign duration, exclusivity conditions.

---

## 5. Admin Growth Console

### Current State (✅ Functional)

The Growth Console at `/[locale]/admin/growth` has four tabs:

1. **Dashboard** — KPI counters, channel readiness status, growth funnel, lead intake form, discovered leads table, outreach queue, matchmaker, operating rule.

2. **Sponsor Scout** — Dedicated sponsor lead queue with status, verification, DNC, budget fields, and action buttons (Review, Approve, DNC, Draft).

3. **Creator Scout** — Dedicated creator lead queue with rate, availability, Mawthooq status, and action buttons.

4. **Campaign Hold** — Eligibility gate inspector. Enter campaign ID, see releasable/held status with blocking check details (type, status, evidence, target, expiry, invalidation reason).

### Admin API

- `GET /api/admin/scouting` — views: default workspace, regulatory, verifications, eligibility, shortlist, release
- `POST /api/admin/scouting` — 12 actions: review_lead, approve_lead, dnc, draft_outreach, create_verification, review_verification, invalidate_verification, create_eligibility_check, review_eligibility_check, invalidate_eligibility, shortlist, import_csv
- `GET /api/admin/growth` — dashboard data
- `POST /api/admin/verify` — organization verification

---

## 6. Marketplace & CRM

### Current State

| Component | Status |
|-----------|--------|
| Sponsor directory | ❌ |
| Creator directory | ❌ |
| Event directory | ❌ |
| Sponsorship marketplace | ✅ Opportunity browsing with search/filter |
| Search and filters | ✅ Category, city, price, text search |
| Category browsing | ✅ Category tabs with icons |
| Recommended matches | ✅ AI planner with matching engine |
| Favorites | ✅ Favorite button with DB persistence |
| Shortlists | 🔶 campaign_shortlists for admin, not user-facing |
| Proposal management | 🔶 proposals table exists, basic deal flow |
| Negotiation workspace | ✅ Deal room with messaging, stage tracking |
| Campaign management | ✅ Campaign CRUD with pilot flow |

### Commercial Pipeline

The deals table supports a 21-stage pipeline from `inquiry` through `completed`. The pilot flow uses a simplified 7-stage subset: `offer → accepted → awaiting_stream → awaiting_evidence_approval → completed → disputed → cancelled`.

**Missing**: The full marketplace pipeline stages (Discovered → Qualified → Matched → Proposal Prepared → Contacted → Interested → Negotiating → Approval Pending → Agreement Signed → Campaign Active → Campaign Completed → Renewal) need mapping to the existing deal stages.

---

## 7. Design System

### Current Identity

| Token | Value |
|-------|-------|
| Primary | `--green: #0f6b4e` |
| Primary Dark | `--green-2: #0a513c` |
| Primary Light | `--green-3: #dff4ea` |
| Accent | `--gold: #b69248` |
| Accent Light | `--gold-soft: #f5eddb` |
| Ink | `--ink: #10271f` |
| Muted | `--muted: #6f817a` |
| Background | `--bg: #f7faf8` |
| Panel | `--panel: #ffffff` |
| Border | `--line: #dfe8e4` |
| Radius Large | `--radius: 22px` |
| Radius Small | `--radius-sm: 14px` |
| Shadow | `0 18px 50px rgba(20,63,49,.09)` |

### Typography

- **Current**: System fonts (`"Segoe UI", Tahoma, Arial, sans-serif`)
- **Installed but not applied**: `@fontsource-variable/inter` and `@fontsource/ibm-plex-sans-arabic`
- **Required**: Apply Inter as primary Latin font, IBM Plex Sans Arabic for Arabic text

### RTL/LTR Support

- ✅ `dir` attribute set on `<html>` based on locale
- ✅ CSS uses logical properties (`inset-inline-start/end`, `padding-inline`, `border-inline-start`)
- ✅ Locale-aware content with AR/EN variants
- 🔶 Some hardcoded directional values remain

### Responsive Design

- ✅ Container uses `width: min(1180px, calc(100% - 40px))`
- ✅ Mobile nav component with hamburger menu
- 🔶 Grid layouts break on small screens (opportunity-grid, dashboard-grid)
- ❌ No `@media` breakpoints defined in globals.css

### Dark/Light Theme

- ❌ Not implemented. All colors are light-mode only.
- Required: CSS custom properties already in place, need `@media (prefers-color-scheme: dark)` overrides and optional toggle.

---

## 8. Premium Visual Identity — Required Changes

### Typography Upgrade
1. Import and apply Inter Variable as the primary font family
2. Import and apply IBM Plex Sans Arabic for Arabic text and mixed content
3. Establish type scale: Display (58px), H1 (40px), H2 (34px), H3 (18px), Body (14px), Small (11px), Micro (9px)

### Color Refinement
- Keep the green/gold palette — it's distinctive and appropriate for Saudi market
- Add deeper contrast levels for accessibility
- Introduce subtle gradients and depth cues
- Add dark mode token overrides

### Layout & Spacing
- Responsive breakpoints: 480px (mobile), 768px (tablet), 1024px (desktop), 1280px (wide)
- Consistent section padding: 80px desktop, 48px mobile
- Card hover animations and micro-interactions
- Smooth page transitions

### Component Library Improvements
- Premium card designs with subtle shadows and hover states (existing but can be refined)
- Professional data tables for dashboards
- Chart components (bar, line, pie, gauge)
- Skeleton loading states
- Toast notifications
- Modal dialogs
- Stepper/wizard components for multi-step flows

### Brand Elements
- Logo mark ✅ (green gradient square with "S")
- Tagline ✅ ("Smarter sponsorship and advertising decisions" / "قرارات رعاية وإعلان أذكى")
- Trust badges (Saudi-first, GCC-ready, Mawthooq-aware)
- Professional imagery strategy (gradient covers per category exist)

---

## 9. Mermaid: User Journey Map

```mermaid
flowchart TB
    subgraph Public["Public Website"]
        Home[Home Page]
        Explore[Explore Marketplace]
        ForBrands[For Brands]
        ForCreators[For Creators]
        Pricing[Pricing]
        HowItWorks[How It Works]
    end

    subgraph Auth["Authentication"]
        Register[Register]
        Login[Login]
    end

    subgraph Sponsor["Sponsor Journey"]
        SProfile[Complete Profile]
        SVerify[Submit Verification]
        SCampaign[Create Campaign]
        SMatch[Review AI Matches]
        SOffer[Send Offer]
        SNegotiate[Negotiate in Deal Room]
        SApprove[Approve Deal]
        STrack[Track Campaign]
        SReport[View Reports]
    end

    subgraph Creator["Creator / Owner Journey"]
        CProfile[Complete Profile]
        CVerify[Submit Verification]
        COpportunity[Create Opportunity]
        CPackage[Set Packages]
        CReview[Review Proposals]
        CNegotiate[Negotiate in Deal Room]
        CDeliver[Deliver Sponsorship]
        CEarnings[Track Earnings]
    end

    Home --> Register
    ForBrands --> Register
    ForCreators --> Register
    Explore --> Login
    Register --> SProfile
    Register --> CProfile

    SProfile --> SVerify --> SCampaign --> SMatch --> SOffer --> SNegotiate --> SApprove --> STrack --> SReport
    CProfile --> CVerify --> COpportunity --> CPackage --> CReview --> CNegotiate --> CDeliver --> CEarnings
```
