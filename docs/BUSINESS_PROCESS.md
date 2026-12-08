# SponsorLoop — Business Processes

> Last updated: 2026-12-07

This document maps every core business process, identifies which components exist and which are missing, and provides Mermaid diagrams for each flow.

---

## 1. Sponsor Registration & Onboarding

### Status: [PARTIALLY EXISTING]

**Existing**: Sign-up API (`/api/auth/sign-up`), organization creation, membership assignment, JWT session, locale selection, basic verification checks table.

**Missing**: Document upload for verification, guided onboarding wizard, profile completeness tracking, subscription selection, payment method setup.

```mermaid
flowchart TD
    START([Sponsor visits website]) --> LANDING[View landing page & value proposition]
    LANDING --> REGISTER[Click 'Become a Sponsor']

    subgraph "Registration [EXISTING]"
        REGISTER --> FORM[Fill sign-up form:<br/>name, email, password,<br/>organization name, type]
        FORM --> VALIDATE[Server validates input<br/>via Zod schema]
        VALIDATE -->|Invalid| ERROR[Show validation errors]
        ERROR --> FORM
        VALIDATE -->|Valid| CREATE_USER[Create user record]
        CREATE_USER --> CREATE_ORG[Create organization<br/>org_type = 'brand']
        CREATE_ORG --> CREATE_MEMBER[Create membership<br/>role = 'advertiser']
        CREATE_MEMBER --> SESSION[Issue JWT session<br/>2h expiry, stored in web_sessions]
    end

    subgraph "Onboarding [MISSING]"
        SESSION --> PROFILE[Complete company profile:<br/>logo, description, industry,<br/>website, social links]
        PROFILE --> DOCS[Upload verification documents:<br/>commercial registration,<br/>Mawthooq certificate]
        DOCS --> VERIFY_SUBMIT[Submit for verification]
        VERIFY_SUBMIT --> ADMIN_REVIEW{Admin reviews}
        ADMIN_REVIEW -->|Approved| VERIFIED[Organization verified ✓]
        ADMIN_REVIEW -->|Rejected| REJECTED[Request corrections]
        REJECTED --> DOCS
    end

    subgraph "Activation [MISSING]"
        VERIFIED --> PLAN[Select subscription plan]
        PLAN --> PAYMENT_METHOD[Add payment method]
        PAYMENT_METHOD --> READY[Account active —<br/>ready to create campaigns]
    end

    READY --> CAMPAIGN[Create first campaign]

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545

    class FORM,VALIDATE,ERROR,CREATE_USER,CREATE_ORG,CREATE_MEMBER,SESSION existing
    class PROFILE,DOCS,VERIFY_SUBMIT,ADMIN_REVIEW,VERIFIED,REJECTED,PLAN,PAYMENT_METHOD,READY missing
```

---

## 2. Creator & Opportunity Owner Onboarding

### Status: [PARTIALLY EXISTING]

**Existing**: Sign-up with org_type variants (rights_holder, creator, community, media), opportunity creation form, inventory packages.

**Missing**: Media kit builder, audience verification, platform account linking, self-service verification document upload.

```mermaid
flowchart TD
    START([Creator/organizer visits website]) --> LANDING[View 'Find a Sponsor' page]
    LANDING --> REGISTER[Click 'Find a Sponsor']

    subgraph "Registration [EXISTING]"
        REGISTER --> FORM[Sign-up form with<br/>org_type selection]
        FORM --> CREATE[Create user + org +<br/>membership role = 'owner']
        CREATE --> SESSION[JWT session issued]
    end

    subgraph "Profile Setup [PARTIALLY EXISTING]"
        SESSION --> OPP[Create opportunity:<br/>title, category, description,<br/>pricing, audience, formats]
        OPP --> PACKAGES[Define inventory packages:<br/>name, price, entitlements]
        PACKAGES --> PUBLISH[Publish opportunity<br/>status = 'published']
    end

    subgraph "Verification [PARTIALLY EXISTING]"
        PUBLISH --> ADMIN_CHECK{Admin verification}
        ADMIN_CHECK -->|Approved| VERIFIED[verification_status = 'verified']
        ADMIN_CHECK -->|Rejected| FIX[Request corrections]
        FIX --> OPP
    end

    subgraph "Enhanced Profile [MISSING]"
        VERIFIED --> MEDIA_KIT[Build media kit:<br/>audience stats, past sponsors,<br/>case studies, rate card]
        MEDIA_KIT --> PLATFORM_LINK[Link social accounts:<br/>TikTok, YouTube, Instagram]
        PLATFORM_LINK --> AUDIENCE_VERIFY[Verify audience metrics<br/>via platform APIs]
        AUDIENCE_VERIFY --> MAWTHOOQ[Mawthooq certification check]
    end

    MAWTHOOQ --> DISCOVERABLE[Visible in marketplace<br/>and to AI matching]

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545
    classDef partial fill:#fff3cd,stroke:#ffc107

    class FORM,CREATE,SESSION existing
    class OPP,PACKAGES,PUBLISH partial
    class ADMIN_CHECK,VERIFIED,FIX partial
    class MEDIA_KIT,PLATFORM_LINK,AUDIENCE_VERIFY,MAWTHOOQ missing
```

---

## 3. Campaign Matching & Deal Closure

### Status: [PARTIALLY EXISTING]

**Existing**: `matchOpportunities()` with 8-factor weighted scoring, `matches` table, deal creation through pilot invite route, proposal versioning, deal messages, deal stage transitions (22 stages + pilot stages).

**Missing**: Automated proposal generation, negotiation AI, counter-offer management, agreement templates, e-signature integration.

```mermaid
flowchart TD
    subgraph "Campaign Creation [EXISTING]"
        SPONSOR[Sponsor creates campaign] --> CAMPAIGN[Campaign record:<br/>title, objective, budget,<br/>target audience, dates]
    end

    subgraph "AI Matching [EXISTING]"
        CAMPAIGN --> MATCH_ENGINE[matchOpportunities:<br/>audience × 0.25 +<br/>objective × 0.20 +<br/>budget × 0.15 +<br/>geography × 0.10 +<br/>trust × 0.10 +<br/>performance × 0.10 +<br/>availability × 0.05 +<br/>brandSafety × 0.05]
        MATCH_ENGINE --> RESULTS[Ranked match results<br/>with bilingual reasons]
        RESULTS --> SAVE_MATCH[Save to matches table<br/>with score + explanation]
    end

    subgraph "Shortlisting [EXISTING]"
        SAVE_MATCH --> SHORTLIST[shortlistCreators:<br/>category, language, budget,<br/>availability, compliance scoring]
        SHORTLIST --> CANDIDATES[Top N candidates<br/>with missing evidence list]
    end

    subgraph "Eligibility Gate [EXISTING]"
        CANDIDATES --> ELIG_CHECK[checkCampaignReleasable:<br/>all blocking checks must be<br/>passed or waived]
        ELIG_CHECK -->|Blocked| HOLD[Campaign on hold:<br/>show blocking reasons]
        HOLD --> RESOLVE[Resolve: review verification,<br/>waive, or reject]
        RESOLVE --> ELIG_CHECK
        ELIG_CHECK -->|Releasable| INVITE[Send offer via<br/>pilot invite route]
    end

    subgraph "Deal Pipeline [EXISTING]"
        INVITE --> DEAL[Deal created:<br/>stage = 'offer']
        DEAL --> ACCEPT{Creator accepts?}
        ACCEPT -->|Yes| AWAITING[stage = 'awaiting_stream']
        ACCEPT -->|No| DECLINED[Deal declined]

        AWAITING --> STREAM[Creator delivers content]
        STREAM --> EVIDENCE[Submit evidence:<br/>recording URL, timestamps]
        EVIDENCE --> REVIEW{Admin reviews evidence}
        REVIEW -->|Approved| COMPLETE[stage = 'completed']
        REVIEW -->|Rejected| CORRECTION[Request correction]
        CORRECTION --> EVIDENCE
    end

    subgraph "Negotiation [MISSING]"
        DEAL -.-> COUNTER[Counter-offer]
        COUNTER -.-> NEGOTIATE[Negotiate terms]
        NEGOTIATE -.-> AGREE[Agree on final terms]
        AGREE -.-> CONTRACT[Generate agreement]
        CONTRACT -.-> SIGN[E-signature]
    end

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545

    class SPONSOR,CAMPAIGN,MATCH_ENGINE,RESULTS,SAVE_MATCH,SHORTLIST,CANDIDATES,ELIG_CHECK,HOLD,RESOLVE,INVITE,DEAL,ACCEPT,AWAITING,STREAM,EVIDENCE,REVIEW,COMPLETE,CORRECTION,DECLINED existing
    class COUNTER,NEGOTIATE,AGREE,CONTRACT,SIGN missing
```

---

## 4. Compliance & Human Approval

### Status: [EXISTING]

**Existing**: Party verifications (8 check types), campaign eligibility checks (8 check types), eligibility gate (`checkCampaignReleasable`), DNC enforcement (`isDoNotContact`), regulatory source registry (`REGULATORY_SOURCES_REVIEWED`), admin verification API, audit log.

**Missing**: Automated compliance checking against external registries, self-service document submission for creators, real-time Mawthooq registry lookup.

```mermaid
flowchart TD
    subgraph "Party Verification [EXISTING]"
        TRIGGER[Campaign or lead requires verification] --> PV_CREATE[Create party_verification:<br/>check_type = identity | account_control |<br/>representative_authority |<br/>commercial_registration |<br/>business_verification |<br/>mawthooq_licence |<br/>mawthooq_applicability |<br/>budget_authority]

        PV_CREATE --> MANUAL_REVIEW[Admin manual review]
        MANUAL_REVIEW --> PV_DECISION{Decision}
        PV_DECISION -->|Verified| PV_PASS[status = 'verified'<br/>+ evidence summary]
        PV_DECISION -->|Failed| PV_FAIL[status = 'failed']
        PV_DECISION -->|N/A| PV_NA[status = 'not_applicable'<br/>+ reason]
        PV_DECISION -->|Expired| PV_EXP[status = 'expired'<br/>or needs_recheck]
    end

    subgraph "Campaign Eligibility [EXISTING]"
        CAMPAIGN[Campaign activation requested] --> EC_CREATE[Create eligibility checks:<br/>mawthooq_licence |<br/>product_category |<br/>platform_disclosure |<br/>confirmed_budget |<br/>content_usage_rights |<br/>sponsor_verification |<br/>creator_verification |<br/>representative_authority]

        EC_CREATE --> EC_LINK[Link to party_verification<br/>if applicable]
        EC_LINK --> EC_REVIEW[Admin reviews each check]
        EC_REVIEW --> EC_STATUS{Status}
        EC_STATUS -->|Passed| EC_PASS[status = 'passed']
        EC_STATUS -->|Waived| EC_WAIVE[status = 'waived'<br/>with justification]
        EC_STATUS -->|Failed| EC_FAIL[status = 'failed']
    end

    subgraph "Release Gate [EXISTING]"
        EC_PASS --> GATE[checkCampaignReleasable]
        EC_WAIVE --> GATE
        EC_FAIL --> GATE
        GATE --> GATE_CHECK{All blocking checks<br/>passed or waived?}
        GATE_CHECK -->|Yes| RELEASE[Campaign releasable ✓<br/>Invite route returns 200]
        GATE_CHECK -->|No| BLOCK[Campaign blocked ✗<br/>Invite route returns 403<br/>with blocking reasons]
    end

    subgraph "DNC Enforcement [EXISTING]"
        OUTREACH_REQ[Outreach requested] --> DNC_CHECK[isDoNotContact check]
        DNC_CHECK -->|DNC = true| DNC_BLOCK[Block outreach]
        DNC_CHECK -->|DNC = false| DNC_ALLOW[Allow outreach]
    end

    subgraph "Regulatory Registry [EXISTING]"
        REG[REGULATORY_SOURCES_REVIEWED]
        REG --> MAW[mawthooq:<br/>MC Electronic Advertising Reg<br/>elan.mc.gov.sa]
        REG --> PPD[paidPromotionDisclosure:<br/>MC, NOT CMA]
        REG --> CR[commercialRegistration:<br/>MC registry]
        REG --> PDPL[pdpl:<br/>SDAIA data protection]
    end

    subgraph "Audit Trail [EXISTING]"
        PV_PASS --> AUDIT[audit_log]
        PV_FAIL --> AUDIT
        EC_PASS --> AUDIT
        RELEASE --> AUDIT
        BLOCK --> AUDIT
    end

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545

    class TRIGGER,PV_CREATE,MANUAL_REVIEW,PV_DECISION,PV_PASS,PV_FAIL,PV_NA,PV_EXP existing
    class CAMPAIGN,EC_CREATE,EC_LINK,EC_REVIEW,EC_STATUS,EC_PASS,EC_WAIVE,EC_FAIL existing
    class GATE,GATE_CHECK,RELEASE,BLOCK existing
    class OUTREACH_REQ,DNC_CHECK,DNC_BLOCK,DNC_ALLOW existing
    class REG,MAW,PPD,CR,PDPL existing
    class AUDIT existing
```

---

## 5. Campaign Execution & Performance Measurement

### Status: [PARTIALLY EXISTING]

**Existing**: Pilot deal flow (offer → accepted → awaiting_stream → awaiting_evidence_approval → completed), `measurement_events` table (metric + value + source + timestamp), deliverables tracker component, deal events log.

**Missing**: Real-time performance dashboards, automated metric collection via platform APIs, attribution modeling, ROI calculation engine, report generation.

```mermaid
flowchart TD
    subgraph "Activation [EXISTING]"
        DEAL_SIGNED[Deal completed / accepted] --> PLAN[Campaign planning:<br/>deliverables, timeline, scripts]
        PLAN --> ACTIVATE[Campaign goes live]
    end

    subgraph "Execution [EXISTING]"
        ACTIVATE --> DELIVER[Creator delivers content:<br/>livestream, post, mention]
        DELIVER --> EVIDENCE[Submit evidence:<br/>recording URL, timestamps,<br/>screenshots]
        EVIDENCE --> ADMIN_REVIEW{Admin reviews evidence}
        ADMIN_REVIEW -->|Approved| APPROVED[Evidence approved]
        ADMIN_REVIEW -->|Correction needed| CORRECT[Request correction]
        CORRECT --> EVIDENCE
    end

    subgraph "Measurement [PARTIALLY EXISTING]"
        APPROVED --> METRICS[Record measurement_events:<br/>impressions, clicks,<br/>engagement, conversions]
        METRICS --> ATTR[Attribution analysis:<br/>promo codes, UTM links,<br/>direct traffic]
        ATTR --> PERF[Performance report:<br/>reach, engagement rate,<br/>conversion rate, CPA]
    end

    subgraph "Reporting [MISSING]"
        PERF -.-> DASHBOARD[Sponsor dashboard:<br/>ROI, ROAS, comparisons]
        PERF -.-> CREATOR_REPORT[Creator performance:<br/>delivery confirmation,<br/>audience impact]
        PERF -.-> EXPORT[Downloadable reports:<br/>PDF, CSV]
    end

    subgraph "Settlement [MISSING]"
        APPROVED -.-> INVOICE[Generate invoice]
        INVOICE -.-> PAYMENT[Process payment]
        PAYMENT -.-> SETTLE[Settlement to creator]
        SETTLE -.-> RECEIPT[Payment receipt]
    end

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545
    classDef partial fill:#fff3cd,stroke:#ffc107

    class DEAL_SIGNED,PLAN,ACTIVATE,DELIVER,EVIDENCE,ADMIN_REVIEW,APPROVED,CORRECT existing
    class METRICS partial
    class ATTR,PERF partial
    class DASHBOARD,CREATOR_REPORT,EXPORT missing
    class INVOICE,PAYMENT,SETTLE,RECEIPT missing
```

---

## 6. Payment & Platform Revenue Lifecycle

### Status: [MISSING]

No payment processing, billing, invoicing, or revenue collection exists in the current codebase. The `deals.agreed_amount` field stores the financial terms, but no money movement is implemented.

```mermaid
flowchart TD
    subgraph "Deal Agreement [EXISTING]"
        DEAL[Deal finalized:<br/>agreed_amount in SAR] --> AMOUNT[Store agreed_amount<br/>in deals table]
    end

    subgraph "Invoice Generation [MISSING]"
        AMOUNT -.-> CALC[Calculate:<br/>deal amount + platform fee]
        CALC -.-> SPONSOR_INVOICE[Sponsor invoice:<br/>deal amount + commission]
        CALC -.-> PLATFORM_FEE[Platform fee:<br/>8-15% commission]
    end

    subgraph "Payment Collection [MISSING]"
        SPONSOR_INVOICE -.-> GATEWAY[Payment gateway:<br/>Moyasar / HyperPay / Tap]
        GATEWAY -.-> ESCROW[Hold in escrow<br/>pending delivery]
    end

    subgraph "Settlement [MISSING]"
        ESCROW -.-> DELIVERY_CONFIRMED{Delivery confirmed?}
        DELIVERY_CONFIRMED -->|Yes| RELEASE_PAYMENT[Release to creator:<br/>agreed amount - platform fee]
        DELIVERY_CONFIRMED -->|Dispute| DISPUTE[Hold for resolution]
        DISPUTE -.-> RESOLVE{Resolution}
        RESOLVE -->|Favor creator| RELEASE_PAYMENT
        RESOLVE -->|Favor sponsor| REFUND[Refund to sponsor]
    end

    subgraph "Revenue Recognition [MISSING]"
        PLATFORM_FEE -.-> RECOGNIZE[Recognize revenue<br/>on delivery confirmation]
        RECOGNIZE -.-> REPORT[Financial reports:<br/>GMV, revenue, margins]
    end

    subgraph "Tax & Compliance [MISSING]"
        RECOGNIZE -.-> VAT[VAT calculation<br/>15% Saudi Arabia]
        VAT -.-> TAX_REPORT[Tax reporting]
    end

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545

    class DEAL,AMOUNT existing
    class CALC,SPONSOR_INVOICE,PLATFORM_FEE,GATEWAY,ESCROW,DELIVERY_CONFIRMED,RELEASE_PAYMENT,DISPUTE,RESOLVE,REFUND,RECOGNIZE,REPORT,VAT,TAX_REPORT missing
```

---

## 7. Error Handling & Retry Mechanisms

### Status: [PARTIALLY EXISTING]

**Existing**: Zod validation on API inputs, JWT verification with error handling, database constraint checks (CHECK constraints, UNIQUE indexes), rate limiting (`request-rate-limit.ts`), try/catch in scouting import with error counting.

**Missing**: Structured error codes, retry with exponential backoff, dead letter queue, circuit breaker for external APIs, error monitoring/alerting.

```mermaid
flowchart TD
    subgraph "Input Validation [EXISTING]"
        REQUEST[API Request] --> ZOD{Zod schema validation}
        ZOD -->|Invalid| R400[400 Bad Request<br/>with field errors]
        ZOD -->|Valid| AUTH_CHECK{Auth check}
    end

    subgraph "Authentication [EXISTING]"
        AUTH_CHECK --> JWT{JWT verification}
        JWT -->|Invalid/Expired| R401[401 Unauthorized]
        JWT -->|Valid| SESSION_CHECK{Session in web_sessions?}
        SESSION_CHECK -->|No| R401
        SESSION_CHECK -->|Yes| ROLE_CHECK{Role authorized?}
        ROLE_CHECK -->|No| R403[403 Forbidden]
        ROLE_CHECK -->|Yes| PROCESS[Process request]
    end

    subgraph "Database Operations [EXISTING]"
        PROCESS --> DB_OP{Database operation}
        DB_OP -->|Constraint violation| R409[409 Conflict<br/>or 400 with details]
        DB_OP -->|Connection error| R500[500 Internal Error]
        DB_OP -->|Success| RESPONSE[200/201 Response]
    end

    subgraph "Rate Limiting [EXISTING]"
        REQUEST --> RATE{Rate limit check}
        RATE -->|Exceeded| R429[429 Too Many Requests]
        RATE -->|OK| ZOD
    end

    subgraph "Agent Error Handling [MISSING]"
        AGENT_TASK[Agent task] -.-> EXECUTE{Execute}
        EXECUTE -->|Transient failure| RETRY[Retry with<br/>exponential backoff:<br/>1s → 2s → 4s → 8s → 16s]
        RETRY -->|Max retries| DLQ[Dead letter queue]
        EXECUTE -->|API rate limit| BACKOFF[Wait for rate limit<br/>window reset]
        EXECUTE -->|Permanent failure| LOG_FAIL[Log failure +<br/>alert admin]
        EXECUTE -->|Success| LOG_SUCCESS[Log success +<br/>update job state]
    end

    subgraph "External API Resilience [MISSING]"
        EXT_CALL[External API call] -.-> CIRCUIT{Circuit breaker}
        CIRCUIT -->|Open| FALLBACK[Return cached/fallback]
        CIRCUIT -->|Closed| CALL[Make API call]
        CALL -->|Timeout| TIMEOUT[Retry or fallback]
        CALL -->|Error| TRACK[Track failure rate]
        TRACK -->|Threshold exceeded| OPEN[Open circuit breaker]
        CALL -->|Success| EXT_RESULT[Return result]
    end

    classDef existing fill:#d4edda,stroke:#28a745
    classDef missing fill:#f8d7da,stroke:#dc3545

    class REQUEST,ZOD,R400,AUTH_CHECK,JWT,R401,SESSION_CHECK,ROLE_CHECK,R403,PROCESS,DB_OP,R409,R500,RESPONSE,RATE,R429 existing
    class AGENT_TASK,EXECUTE,RETRY,DLQ,BACKOFF,LOG_FAIL,LOG_SUCCESS missing
    class EXT_CALL,CIRCUIT,FALLBACK,CALL,TIMEOUT,TRACK,OPEN,EXT_RESULT missing
```

---

## 8. Component Inventory Summary

### Existing Components (Reusable)

| Component | File(s) | Reuse Potential |
|-----------|---------|-----------------|
| Auth system | `lib/session.ts`, sign-in/sign-up routes | [REUSABLE] — extend for subscription tiers |
| Organization model | `sql/schema.sql` organizations table | [REUSABLE] — add profile fields |
| Matching engine | `lib/matching.ts` | [REUSABLE] — extend with more factors |
| Deal pipeline | `lib/deal-transitions.ts`, deal routes | [REUSABLE] — add payment stages |
| Growth leads | `lib/growth-engine.ts`, `lib/scouting.ts` | [REUSABLE] — connect to agent runtime |
| Eligibility gate | `lib/scouting.ts` checkCampaignReleasable | [REUSABLE] — no changes needed |
| Party verification | `lib/scouting.ts` verification CRUD | [REUSABLE] — add automated checks |
| Audit log | `lib/audit.ts` | [REUSABLE] — no changes needed |
| I18n | `lib/i18n.ts` | [REUSABLE] — add more strings |
| Rate limiting | `lib/request-rate-limit.ts` | [REUSABLE] — no changes needed |
| Notifications | notifications table + bell component | [REUSABLE] — add push/email channels |

### Missing Components (New Build Required)

| Component | Priority | Complexity |
|-----------|----------|------------|
| Payment gateway integration | High | High |
| Subscription/billing engine | Medium | Medium |
| Agent runtime (scheduler + queue) | High | High |
| Bot B deal-making agent | High | High |
| Sponsor dashboard (financial ROI) | High | Medium |
| Creator dashboard (earnings, media kit) | High | Medium |
| Premium public website | High | Medium |
| CRM pipeline management | Medium | Medium |
| Report generation | Medium | Low |
| E-signature integration | Low | Medium |
| Real-time metric collection | Low | High |

### Integration Boundaries

| Integration | Type | Status |
|-------------|------|--------|
| PostgreSQL | Database | [EXISTING] — pg pool, migrations 001-009 |
| TikTok Business API | Platform data | [MISSING] — gated, manual fallback |
| YouTube Data API | Platform data | [MISSING] |
| Instagram Graph API | Platform data | [MISSING] |
| Mawthooq (elan.mc.gov.sa) | Compliance registry | [MISSING] — manual verification |
| Payment gateway (Moyasar/HyperPay) | Payments | [MISSING] |
| Email service | Communications | [EXISTING] — `lib/email.ts` stub |
| Cloudflare R2 | Document storage | [EXISTING] — `lib/r2-documents.ts` |
| Vercel | Hosting & deployment | [EXISTING] — project configured |
| OpenAI | AI copy generation | [EXISTING] — `lib/openai.ts` gated |
