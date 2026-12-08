# Consent and Governance

## Overview

SponsorLoop implements a consent-first architecture where no data is published, no outreach is sent, and no profiles are shared without explicit, recorded consent. Implementation spans `lib/consent.ts`, `lib/communication.ts`, and the `consent_records` / `publication_approvals` tables.

## Consent Types

| Type | Purpose |
|------|---------|
| `terms_of_service` | Platform terms acceptance |
| `privacy_notice` | PDPL privacy notice acknowledgment |
| `marketing` | Marketing communications |
| `email` | Email channel consent |
| `whatsapp` | WhatsApp channel consent |
| `profile_publication` | Public profile listing |
| `brand_usage` | Brand name/logo in marketplace |
| `logo_usage` | Logo display on platform |
| `campaign_participation` | Participation in campaigns |
| `contract_acceptance` | Agreement/contract terms |

## Consent Record Structure

Every consent action creates an immutable record:
- `organizationId` — which entity granted consent
- `consentType` — what was consented to
- `granted` / `grantedBy` / `grantedAt` — positive consent trail
- `withdrawnAt` / `withdrawnBy` — withdrawal trail (never deleted)
- `policyVersion` — which version of the policy was shown
- `scope` — optional scope limitation
- `evidence` — reference to proof of consent

## Publication Approval Gate

Discovered profiles remain private until publication approval (`publication_approvals` table):
1. Bot A discovers an entity → stored as private prospect
2. Human reviews the prospect
3. Explicit publication approval recorded with approver identity
4. Only then does the entity appear in public marketplace listings

**Discovered profiles must remain private until explicit publication approval is obtained.**

## Communication Controls

The communication gateway (`lib/communication.ts`) enforces:

1. **Consent check** — `hasConsent(entityId, channel)` must return `true`
2. **DNC registry** — entity must not be on the do-not-contact list
3. **Channel eligibility** — `checkSendEligibility()` validates all prerequisites
4. **Rate limiting** — orchestrator enforces daily outreach limits
5. **Approval reference** — messages carry `approvalRef` and `consentRef` for audit

```
sendMessage() → checkSendEligibility() → hasConsent() → DNC check → rate limit → queue
```

**Actual outbound communication is disabled until required permissions, credentials, and regulatory controls are confirmed.** The system queues messages but does not deliver them until channel integrations (SendGrid, Twilio, etc.) are configured and verified.

## PDPL Compliance

Saudi Personal Data Protection Law (PDPL) compliance measures:
- **Data minimization** — collect only what's needed for the stated purpose
- **Purpose limitation** — data used only for consented purposes
- **Data subject rights** — framework for access, correction, deletion requests
- **Audit trail** — all consent changes and data access logged
- **Cross-border** — data residency awareness for GCC expansion

## Audit Trail

The compliance page (`app/[locale]/compliance/page.tsx`) displays:
- Organization verification state
- Creator licensing status
- Privacy & PDPL controls
- Fulfillment evidence requirements
- Data state matrix (verified / declared / pending)

## Security Constraints

- No outreach without explicit consent through the consent gateway
- Profiles stay private until publication approval — no public listing without permission
- Every communication carries consent and approval references for auditability
- Consent withdrawal is recorded but never deletes the original grant record (audit integrity)
