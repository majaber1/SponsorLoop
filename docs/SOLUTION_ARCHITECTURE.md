# Solution Architecture

> Last updated: 2026-12-07

## 1. System Overview

SponsorLoop is a two-sided sponsorship marketplace connecting brands/sponsors with content creators, event organizers, and digital publishers in the Saudi and GCC markets. The platform combines direct customer acquisition (self-service) with autonomous AI agent acquisition (background discovery and deal-making).

```mermaid
graph TB
    subgraph "Client Layer"
        B[Browser — React 19 SSR + CSR]
        M[Mobile Browser — Responsive]
    end

    subgraph "Application Layer — Vercel Edge"
        NX[Next.js 16.3.1 App Router]
        SC[Server Components]
        RH[Route Handlers — app/api/]
        MW[Middleware — i18n routing]
    end

    subgraph "Business Logic"
        AUTH[Session & Auth — jose JWT]
        MATCH[Matching Engine]
        SCOUT[Scouting Engine]
        GROWTH[Growth Engine]
        DEAL[Deal Transitions]
        AUDIT[Audit Logger]
        RL[Rate Limiter]
    end

    subgraph "Data Layer"
        PG[(PostgreSQL 16)]
        R2[Cloudflare R2 — Documents]
    end

    subgraph "External Services"
        OAI[OpenAI API — AI Copy]
        TT[TikTok Business API — Gated]
        EMAIL[Email Service — Gated]
    end

    subgraph "Agent Layer — Planned"
        BOTA[Bot A — Opportunity Scout]
        BOTB[Bot B — Deal Maker]
        SCHED[Scheduler — Vercel Cron]
        QUEUE[Job Queue — DB-backed]
    end

    B --> NX
    M --> NX
    NX --> SC
    NX --> RH
    RH --> AUTH
    RH --> MATCH
    RH --> SCOUT
    RH --> GROWTH
    RH --> DEAL
    RH --> AUDIT
    RH --> RL
    AUTH --> PG
    MATCH --> PG
    SCOUT --> PG
    GROWTH --> PG
    DEAL --> PG
    AUDIT --> PG
    GROWTH --> R2
    GROWTH --> OAI
    GROWTH --> TT
    GROWTH --> EMAIL
    SCHED --> BOTA
    SCHED --> BOTB
    BOTA --> PG
    BOTB --> PG
    BOTA --> BOTB
```

## 2. Application Architecture

### 2.1 Framework

| Component | Technology | Version |
|-----------|-----------|---------|
| Framework | Next.js (App Router) | 16.3.1 |
| Runtime | React (Server + Client Components) | 19.2 |
| Language | TypeScript | 5.8 |
| Validation | Zod | 4.0 |
| Auth tokens | jose (JWT) | 6.0 |
| Database driver | pg | 8.13 |
| Testing | Playwright | 1.62 |

### 2.2 Directory Structure

```
app/
├── [locale]/           # Bilingual routing (ar / en)
│   ├── layout.tsx      # Locale-aware HTML shell
│   ├── page.tsx        # Home page
│   ├── admin/          # Admin dashboard, growth console
│   ├── auth/           # Sign-in, sign-up
│   ├── campaigns/      # Campaign creation
│   ├── deals/          # Deal room
│   ├── marketplace/    # Opportunity browse
│   ├── opportunities/  # Opportunity detail/creation
│   ├── pilot/          # Phase 1 pilot flow
│   ├── pricing/        # Pricing page
│   └── ...
├── api/                # Route handlers
│   ├── admin/          # Admin-only endpoints
│   ├── auth/           # Sign-in/up/out
│   ├── campaigns/      # Campaign CRUD
│   ├── deals/          # Deal operations
│   ├── match/          # Matching engine
│   ├── opportunities/  # Opportunity CRUD
│   ├── pilot/          # Pilot campaign flow
│   └── ...
├── globals.css         # Design system
├── layout.tsx          # Root layout
└── page.tsx            # Redirect to /ar or /en
```

### 2.3 Internationalization

Bilingual support via `app/[locale]/` routing:
- **Arabic (ar)**: RTL layout, default locale
- **English (en)**: LTR layout
- `lib/i18n.ts`: locale validation and path helpers
- Layout sets `dir="rtl"` or `dir="ltr"` based on locale
- Content strings are inline per component (not external i18n files)

### 2.4 Rendering Strategy

| Page type | Strategy |
|-----------|----------|
| Public pages (home, marketplace, pricing) | Server Components with dynamic data |
| Interactive forms (campaign, opportunity creation) | Client Components |
| Dashboard | Server Component shell → Client Component interactivity |
| Admin console | Server Component auth gate → Client Component tabs |

## 3. Data Model

### 3.1 Core Tables (migration 001)

```mermaid
erDiagram
    organizations ||--o{ memberships : has
    users ||--o{ memberships : belongs_to
    organizations ||--o{ opportunities : publishes
    organizations ||--o{ campaigns : creates
    campaigns ||--o{ matches : generates
    opportunities ||--o{ matches : receives
    deals }o--|| opportunities : references
    deals }o--|| campaigns : references
    deals ||--o{ deal_events : logs
    deals ||--o{ deal_messages : contains
    deals ||--o{ proposals : versions
    deals ||--o{ measurement_events : tracks
    organizations ||--o{ verification_checks : undergoes
    users ||--o{ notifications : receives

    organizations {
        uuid id PK
        text name_ar
        text name_en
        text org_type
        text verification_status
        text commercial_registration
        text mawthooq_license
    }

    users {
        uuid id PK
        text email UK
        text display_name
        text password_hash
        text locale
    }

    opportunities {
        uuid id PK
        uuid organization_id FK
        text category
        numeric starting_price
        bigint estimated_reach
        text verification_status
        text status
        numeric trust_score
    }

    campaigns {
        uuid id PK
        uuid organization_id FK
        text title
        text objective
        numeric budget
        text status
    }

    deals {
        uuid id PK
        uuid campaign_id FK
        uuid opportunity_id FK
        uuid buyer_org_id FK
        uuid seller_org_id FK
        text stage
        numeric agreed_amount
    }
```

### 3.2 Growth & Scouting Tables (migrations 003, 009)

| Table | Purpose |
|-------|---------|
| `growth_leads` | Discovered sponsors and creators from all sources |
| `growth_outreach` | Outreach message tracking |
| `growth_matches` | AI-suggested brand↔creator pairings |
| `party_verifications` | Identity, Mawthooq, CR, and authority checks per entity |
| `campaign_eligibility_checks` | Release gate — blocking checks before campaign activation |
| `campaign_shortlists` | Scored candidate creators per campaign |
| `growth_imports` | CSV import dedup tracking |

### 3.3 Session & Security Tables (migration 005)

| Table | Purpose |
|-------|---------|
| `web_sessions` | Revocable JWT session registry (2h TTL) |
| `rate_limits` | Per-IP and per-user request throttling |

### 3.4 Pilot Flow Tables (migration 008)

Extended the `campaigns` table with pilot-specific fields (`max_slots`, `payout_amount`, `deliverables`, `eligibility`, etc.) and added `pilot_deals` and `applications` tables for the Phase 1 pilot sponsorship loop.

## 4. Authentication & Authorization

### 4.1 Session Management

```
Sign-in → bcrypt password verify → create JWT (HS256, 2h expiry)
  → INSERT web_sessions (id, user_id, org_id, expires_at)
  → Set HttpOnly cookie "sponsorloop_session"

Each request → extract cookie → jwtVerify → check web_sessions row exists and not expired
  → Return SessionUser { id, email, name, locale, role, organizationId }

Sign-out → DELETE web_sessions row → clear cookie
```

### 4.2 Role-Based Access

| Role | Access |
|------|--------|
| `admin` | Full platform access, growth console, scouting, verification |
| `advertiser` | Campaigns, deals as buyer, matching, analytics |
| `owner` | Opportunities, deals as seller, inventory management |
| `agency` | Multi-org management |

### 4.3 Security Controls

- **Rate limiting**: `lib/request-rate-limit.ts` — per-IP throttling on auth endpoints
- **Audit logging**: `lib/audit.ts` — entity-level before/after state tracking
- **Auth guards**: `lib/auth-guard.ts` — route-level session validation
- **Input validation**: Zod schemas on all API route handlers
- **CSRF**: SameSite=Lax cookies + HttpOnly
- **Password hashing**: bcryptjs with auto salt

## 5. Integration Boundaries

| Integration | Status | Module | Notes |
|-------------|--------|--------|-------|
| PostgreSQL (Neon) | **Active** | `lib/db.ts` | Connection pooling, SSL verify-full |
| Cloudflare R2 | **Configured** | `lib/r2-documents.ts` | Document/file storage |
| OpenAI | **Configured** | `lib/openai.ts` | AI copy generation, fallback mode |
| TikTok Business API | **Gated** | — | Requires OAuth; discovery and messaging gated |
| Email (transactional) | **Gated** | `lib/email.ts` | Verification emails, notifications |
| Mawthooq Registry | **Manual** | `lib/scouting.ts` | elan.mc.gov.sa — manual verification only |

## 6. Deployment Architecture

```mermaid
graph LR
    subgraph "Vercel Platform"
        EDGE[Edge Network / CDN]
        SSR[Serverless Functions — Node.js]
        CRON[Vercel Cron — Planned]
    end

    subgraph "Data Services"
        NEON[(Neon PostgreSQL 16)]
        CF_R2[Cloudflare R2]
    end

    subgraph "External APIs"
        OPENAI[OpenAI API]
        TIKTOK[TikTok Business API]
    end

    USER[User Browser] --> EDGE
    EDGE --> SSR
    SSR --> NEON
    SSR --> CF_R2
    SSR --> OPENAI
    SSR --> TIKTOK
    CRON --> SSR
```

**Production URL**: `sponsorloop-gold.vercel.app`
**Team**: `20262031`
**Project**: `sponsorloop`

### 6.1 Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string |
| `SESSION_SECRET` | JWT signing key (≥32 chars) |
| `OPENAI_API_KEY` | AI copy generation |
| `R2_*` | Cloudflare R2 credentials |

## 7. Existing vs Missing Components

### 7.1 Existing ✅

| Component | Status |
|-----------|--------|
| User registration & authentication | Working |
| Organization & membership management | Working |
| Opportunity CRUD & marketplace browse | Working |
| Campaign creation | Working |
| AI matching engine (8-factor scoring) | Working |
| Deal room (21-stage lifecycle) | Working |
| Pilot campaign flow (offer → completion) | Working |
| Growth scouting (two queues, verification, eligibility gate) | Working |
| Admin dashboard & growth console (4 tabs) | Working |
| Bilingual AR/EN support | Working |
| Pricing page | Working |
| Analytics dashboard | Working |
| Notification system | Working |
| Audit logging | Working |
| Compliance page | Working |

### 7.2 Missing ❌

| Component | Priority | Notes |
|-----------|----------|-------|
| Autonomous agent runtime (Bot A, Bot B) | High | No background workers yet |
| Persistent job scheduler | High | Vercel Cron not configured |
| Public showcase with sample entities | High | Demo data exists but no commercial showcase |
| Sponsor dashboard (financial ROI, ROAS) | High | Basic dashboard exists, needs financial metrics |
| Creator/opportunity owner dashboard | Medium | Basic owner page exists, needs media kit & earnings |
| Premium visual redesign | Medium | Current design is functional but not premium |
| Payment processing | Low | No payment integration |
| E-signature integration | Low | Agreements are manual |
| Real TikTok/YouTube API integration | Low | Gated behind OAuth |
| CRM pipeline management | Medium | Deal stages exist but no CRM-style pipeline view |
| Email campaign system | Low | Email service is gated |

## 8. Scalability Considerations

### 8.1 Current Capacity

- **Database**: Neon PostgreSQL with connection pooling (max 10 connections)
- **Serverless**: Vercel auto-scales function instances
- **Static assets**: CDN-served via Vercel Edge

### 8.2 Scaling Path

| Concern | Current | Recommended |
|---------|---------|-------------|
| DB connections | Pool(10) | Increase pool, add read replicas |
| Background jobs | None | DB-backed queue + Vercel Cron triggers |
| File storage | R2 | Adequate for current scale |
| Search | SQL LIKE | Add full-text search or external index |
| Caching | None | Add Redis or Vercel KV for session/match caching |
| Rate limiting | In-memory per instance | Move to distributed store |

### 8.3 Deployment Constraints

- Vercel serverless functions have a **10s default / 60s max** execution time
- Background agents must use Vercel Cron (max 1 invocation/minute) or external scheduler
- No persistent processes — all state must be in the database
- WebSocket support requires Vercel's Edge Runtime
