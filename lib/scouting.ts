import { randomUUID } from "node:crypto";
import { query } from "./db";
import type { GrowthLead } from "./growth-engine";

// ─── Types ───

export type ScoutLeadStatus =
  | "discovered" | "ready_for_review" | "contacted"
  | "interested" | "approved" | "declined" | "do_not_contact";

export type VerificationCheckType =
  | "identity" | "account_control" | "representative_authority"
  | "commercial_registration" | "business_verification"
  | "mawthooq_licence" | "mawthooq_applicability"
  | "budget_authority";

export type VerificationStatus =
  | "pending" | "verified" | "failed" | "not_applicable" | "expired" | "needs_recheck";

export type EligibilityCheckType =
  | "mawthooq_licence" | "product_category" | "platform_disclosure"
  | "confirmed_budget" | "content_usage_rights" | "sponsor_verification"
  | "creator_verification" | "representative_authority";

export type EligibilityStatus =
  | "pending" | "passed" | "failed" | "waived" | "expired" | "needs_recheck";

export type PartyVerification = {
  id: string;
  organizationId?: string;
  leadId?: string;
  checkType: VerificationCheckType;
  subjectAccount?: string;
  subjectPlatform?: string;
  status: VerificationStatus;
  evidenceSummary?: string;
  evidenceSource?: string;
  notApplicableReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewDate?: string;
  expiresAt?: string;
  recheckDate?: string;
  invalidatedAt?: string;
  invalidationReason?: string;
  createdAt: string;
};

export type CampaignEligibilityCheck = {
  id: string;
  campaignId: string;
  dealId?: string;
  checkType: EligibilityCheckType;
  targetOrgId?: string;
  targetLeadId?: string;
  targetAccount?: string;
  status: EligibilityStatus;
  evidenceSummary?: string;
  evidenceSource?: string;
  partyVerificationId?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  expiresAt?: string;
  recheckDate?: string;
  blocking: boolean;
  invalidatedAt?: string;
  invalidationReason?: string;
  createdAt: string;
};

export type ShortlistEntry = {
  id: string;
  campaignId: string;
  creatorLeadId: string;
  creatorName?: string;
  score: number;
  reasons: string[];
  missingEvidence: string[];
  status: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
};

export type ImportResult = {
  id: string;
  importType: string;
  fileName: string;
  rowCount: number;
  createdCount: number;
  duplicateCount: number;
  errorCount: number;
  createdAt: string;
};

// ─── Domain / canonical dedup helpers ───

export function normalizeDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export function canonicalChannelId(platform: string, profileUrl: string | null | undefined): string | null {
  if (!profileUrl) return null;
  const lower = profileUrl.toLowerCase().trim();
  if (platform === "youtube") {
    const m = lower.match(/youtube\.com\/(?:channel\/|@|c\/)([^/?&#]+)/);
    return m ? `yt:${m[1]}` : null;
  }
  if (platform === "tiktok") {
    const m = lower.match(/tiktok\.com\/@?([^/?&#]+)/);
    return m ? `tt:${m[1]}` : null;
  }
  if (platform === "instagram") {
    const m = lower.match(/instagram\.com\/([^/?&#]+)/);
    return m ? `ig:${m[1]}` : null;
  }
  return null;
}

// ─── Lead CRUD extensions ───

export async function updateScoutLead(
  id: string,
  patch: {
    status?: ScoutLeadStatus;
    doNotContact?: boolean;
    doNotContactReason?: string;
    optedIn?: boolean;
    approvedBy?: string;
    approvalReason?: string;
    indicativeBudget?: number;
    confirmedBudget?: number;
    campaignObjective?: string;
    campaignTiming?: string;
    decisionMaker?: string;
    indicativeRate?: number;
    availability?: string;
    representativeName?: string;
    representativeContact?: string;
    commercialRegistration?: string;
  }
) {
  const sets: string[] = ["updated_at=now()"];
  const vals: unknown[] = [id];
  let idx = 2;

  function add(col: string, val: unknown) {
    if (val !== undefined) {
      sets.push(`${col}=$${idx}`);
      vals.push(val);
      idx++;
    }
  }

  add("status", patch.status);
  add("do_not_contact", patch.doNotContact);
  add("do_not_contact_reason", patch.doNotContactReason);
  if (patch.optedIn !== undefined) {
    add("opted_in", patch.optedIn);
    if (patch.optedIn) {
      sets.push(`opted_in_at=now()`);
    }
  }
  add("approved_by", patch.approvedBy);
  if (patch.approvedBy) {
    sets.push(`approved_at=now()`);
  }
  add("approval_reason", patch.approvalReason);
  add("indicative_budget", patch.indicativeBudget);
  add("confirmed_budget", patch.confirmedBudget);
  add("campaign_objective", patch.campaignObjective);
  add("campaign_timing", patch.campaignTiming);
  add("decision_maker", patch.decisionMaker);
  add("indicative_rate", patch.indicativeRate);
  add("availability", patch.availability);
  add("representative_name", patch.representativeName);
  add("representative_contact", patch.representativeContact);
  add("commercial_registration", patch.commercialRegistration);

  const result = await query<Record<string, unknown>>(
    `UPDATE growth_leads SET ${sets.join(",")} WHERE id=$1 RETURNING *`,
    vals,
  );
  return result.rows[0] ?? null;
}

// ─── CSV Import with dedup ───

export type CsvLeadRow = {
  side: "creator" | "brand";
  name: string;
  handle?: string;
  platform: string;
  profileUrl?: string;
  source?: string;
  sourceDate?: string;
  city?: string;
  categories?: string[];
  website?: string;
  contactChannel?: string;
  contactReason?: string;
  language?: string;
  indicativeBudget?: number;
  indicativeRate?: number;
  commercialRegistration?: string;
};

export async function importLeads(
  rows: CsvLeadRow[],
  importedBy: string,
  fileName: string,
): Promise<ImportResult> {
  const importId = randomUUID();
  let created = 0;
  let duplicates = 0;
  let errors = 0;

  for (const row of rows) {
    try {
      const domain = row.side === "brand" ? normalizeDomain(row.website || row.profileUrl) : null;
      const canonical = row.side === "creator"
        ? canonicalChannelId(row.platform, row.profileUrl)
        : null;

      // Dedup check
      if (canonical) {
        const existing = await query<{ id: string }>(
          "SELECT id FROM growth_leads WHERE canonical_id=$1",
          [canonical],
        );
        if (existing.rows.length > 0) { duplicates++; continue; }
      }
      if (domain && row.side === "brand") {
        const existing = await query<{ id: string }>(
          "SELECT id FROM growth_leads WHERE domain=$1 AND side='brand' LIMIT 1",
          [domain],
        );
        if (existing.rows.length > 0) { duplicates++; continue; }
      }

      const id = randomUUID();
      await query(
        `INSERT INTO growth_leads(
          id,side,name,handle,platform,profile_url,source,source_date,city,
          categories,audience,followers,avg_views,engagement_rate,
          rate_min,rate_max,budget_min,budget_max,
          mawthooq_status,status,qualification_score,
          domain,canonical_id,website,contact_channel,contact_reason,
          language,indicative_budget,indicative_rate,commercial_registration
        ) VALUES(
          $1,$2,$3,$4,$5,$6,$7,$8,$9,
          $10::jsonb,'[]'::jsonb,0,0,0,
          0,0,0,0,
          'unknown','discovered',0,
          $11,$12,$13,$14,$15,
          $16,$17,$18,$19
        )`,
        [
          id, row.side, row.name, row.handle ?? null,
          row.platform, row.profileUrl ?? null,
          row.source ?? "csv", row.sourceDate ?? null,
          row.city ?? null,
          JSON.stringify(row.categories ?? []),
          domain, canonical,
          row.website ?? null, row.contactChannel ?? null,
          row.contactReason ?? null, row.language ?? "ar",
          row.indicativeBudget ?? null, row.indicativeRate ?? null,
          row.commercialRegistration ?? null,
        ],
      );
      created++;
    } catch {
      errors++;
    }
  }

  await query(
    `INSERT INTO growth_imports(id,import_type,file_name,row_count,created_count,duplicate_count,error_count,imported_by)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
    [importId, rows[0]?.side === "brand" ? "sponsor" : "creator", fileName, rows.length, created, duplicates, errors, importedBy],
  );

  return {
    id: importId,
    importType: rows[0]?.side === "brand" ? "sponsor" : "creator",
    fileName,
    rowCount: rows.length,
    createdCount: created,
    duplicateCount: duplicates,
    errorCount: errors,
    createdAt: new Date().toISOString(),
  };
}

// ─── Party Verification CRUD ───

export async function createVerification(input: {
  organizationId?: string;
  leadId?: string;
  checkType: VerificationCheckType;
  subjectAccount?: string;
  subjectPlatform?: string;
}): Promise<PartyVerification> {
  const id = randomUUID();
  const result = await query<Record<string, unknown>>(
    `INSERT INTO party_verifications(id,organization_id,lead_id,check_type,subject_account,subject_platform)
     VALUES($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, input.organizationId ?? null, input.leadId ?? null, input.checkType, input.subjectAccount ?? null, input.subjectPlatform ?? null],
  );
  return rowToVerification(result.rows[0]);
}

export async function reviewVerification(
  id: string,
  reviewedBy: string,
  status: VerificationStatus,
  evidence: { summary?: string; source?: string; notApplicableReason?: string; expiresAt?: string; recheckDate?: string },
): Promise<PartyVerification | null> {
  const result = await query<Record<string, unknown>>(
    `UPDATE party_verifications SET
      status=$2, reviewed_by=$3, reviewed_at=now(), review_date=CURRENT_DATE,
      evidence_summary=$4, evidence_source=$5, not_applicable_reason=$6,
      expires_at=$7::timestamptz, recheck_date=$8::date, updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, status, reviewedBy, evidence.summary ?? null, evidence.source ?? null,
     evidence.notApplicableReason ?? null, evidence.expiresAt ?? null, evidence.recheckDate ?? null],
  );
  return result.rows[0] ? rowToVerification(result.rows[0]) : null;
}

export async function invalidateVerification(id: string, reason: string): Promise<void> {
  await query(
    `UPDATE party_verifications SET status='needs_recheck', invalidated_at=now(), invalidation_reason=$2, updated_at=now() WHERE id=$1`,
    [id, reason],
  );
}

export async function listVerifications(filter: { organizationId?: string; leadId?: string }): Promise<PartyVerification[]> {
  const conditions: string[] = [];
  const vals: unknown[] = [];
  if (filter.organizationId) { vals.push(filter.organizationId); conditions.push(`organization_id=$${vals.length}`); }
  if (filter.leadId) { vals.push(filter.leadId); conditions.push(`lead_id=$${vals.length}`); }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await query<Record<string, unknown>>(`SELECT * FROM party_verifications ${where} ORDER BY created_at DESC`, vals);
  return result.rows.map(rowToVerification);
}

function rowToVerification(r: Record<string, unknown>): PartyVerification {
  return {
    id: r.id as string,
    organizationId: r.organization_id as string | undefined,
    leadId: r.lead_id as string | undefined,
    checkType: r.check_type as VerificationCheckType,
    subjectAccount: r.subject_account as string | undefined,
    subjectPlatform: r.subject_platform as string | undefined,
    status: r.status as VerificationStatus,
    evidenceSummary: r.evidence_summary as string | undefined,
    evidenceSource: r.evidence_source as string | undefined,
    notApplicableReason: r.not_applicable_reason as string | undefined,
    reviewedBy: r.reviewed_by as string | undefined,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at as string).toISOString() : undefined,
    reviewDate: r.review_date as string | undefined,
    expiresAt: r.expires_at ? new Date(r.expires_at as string).toISOString() : undefined,
    recheckDate: r.recheck_date as string | undefined,
    invalidatedAt: r.invalidated_at ? new Date(r.invalidated_at as string).toISOString() : undefined,
    invalidationReason: r.invalidation_reason as string | undefined,
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

// ─── Campaign Eligibility ───

export async function createEligibilityCheck(input: {
  campaignId: string;
  dealId?: string;
  checkType: EligibilityCheckType;
  targetOrgId?: string;
  targetLeadId?: string;
  targetAccount?: string;
  blocking?: boolean;
}): Promise<CampaignEligibilityCheck> {
  const id = randomUUID();
  const result = await query<Record<string, unknown>>(
    `INSERT INTO campaign_eligibility_checks(id,campaign_id,deal_id,check_type,target_org_id,target_lead_id,target_account,blocking)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [id, input.campaignId, input.dealId ?? null, input.checkType,
     input.targetOrgId ?? null, input.targetLeadId ?? null, input.targetAccount ?? null,
     input.blocking ?? true],
  );
  return rowToEligibility(result.rows[0]);
}

export async function reviewEligibilityCheck(
  id: string,
  reviewedBy: string,
  status: EligibilityStatus,
  evidence: { summary?: string; source?: string; partyVerificationId?: string; expiresAt?: string; recheckDate?: string },
): Promise<CampaignEligibilityCheck | null> {
  const result = await query<Record<string, unknown>>(
    `UPDATE campaign_eligibility_checks SET
      status=$2, reviewed_by=$3, reviewed_at=now(),
      evidence_summary=$4, evidence_source=$5,
      party_verification_id=$6::uuid, expires_at=$7::timestamptz, recheck_date=$8::date,
      updated_at=now()
     WHERE id=$1 RETURNING *`,
    [id, status, reviewedBy, evidence.summary ?? null, evidence.source ?? null,
     evidence.partyVerificationId ?? null, evidence.expiresAt ?? null, evidence.recheckDate ?? null],
  );
  return result.rows[0] ? rowToEligibility(result.rows[0]) : null;
}

export async function checkCampaignReleasable(campaignId: string): Promise<{ releasable: boolean; blocking: CampaignEligibilityCheck[] }> {
  const result = await query<Record<string, unknown>>(
    `SELECT * FROM campaign_eligibility_checks WHERE campaign_id=$1 AND blocking=true AND status NOT IN ('passed','waived') ORDER BY created_at`,
    [campaignId],
  );
  const blocking = result.rows.map(rowToEligibility);
  return { releasable: blocking.length === 0, blocking };
}

export async function invalidateEligibilityChecks(campaignId: string, reason: string): Promise<number> {
  const result = await query<Record<string, unknown>>(
    `UPDATE campaign_eligibility_checks SET status='needs_recheck', invalidated_at=now(), invalidation_reason=$2, updated_at=now()
     WHERE campaign_id=$1 AND status IN ('passed','waived') RETURNING id`,
    [campaignId, reason],
  );
  return result.rows.length;
}

export async function listEligibilityChecks(campaignId: string): Promise<CampaignEligibilityCheck[]> {
  const result = await query<Record<string, unknown>>(
    `SELECT * FROM campaign_eligibility_checks WHERE campaign_id=$1 ORDER BY created_at`,
    [campaignId],
  );
  return result.rows.map(rowToEligibility);
}

function rowToEligibility(r: Record<string, unknown>): CampaignEligibilityCheck {
  return {
    id: r.id as string,
    campaignId: r.campaign_id as string,
    dealId: r.deal_id as string | undefined,
    checkType: r.check_type as EligibilityCheckType,
    targetOrgId: r.target_org_id as string | undefined,
    targetLeadId: r.target_lead_id as string | undefined,
    targetAccount: r.target_account as string | undefined,
    status: r.status as EligibilityStatus,
    evidenceSummary: r.evidence_summary as string | undefined,
    evidenceSource: r.evidence_source as string | undefined,
    partyVerificationId: r.party_verification_id as string | undefined,
    reviewedBy: r.reviewed_by as string | undefined,
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at as string).toISOString() : undefined,
    expiresAt: r.expires_at ? new Date(r.expires_at as string).toISOString() : undefined,
    recheckDate: r.recheck_date as string | undefined,
    blocking: r.blocking as boolean,
    invalidatedAt: r.invalidated_at ? new Date(r.invalidated_at as string).toISOString() : undefined,
    invalidationReason: r.invalidation_reason as string | undefined,
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

// ─── Shortlisting ───

export async function shortlistCreators(
  campaignId: string,
  budget: number,
  categories: string[],
  language: string,
  limit = 3,
): Promise<ShortlistEntry[]> {
  const leads = await query<Record<string, unknown>>(
    `SELECT * FROM growth_leads WHERE side='creator' AND status NOT IN ('declined','do_not_contact','rejected','paused')
     AND do_not_contact=false ORDER BY qualification_score DESC LIMIT 50`,
    [],
  );

  const scored: { lead: Record<string, unknown>; score: number; reasons: string[]; missing: string[] }[] = [];

  for (const lead of leads.rows) {
    const lCats = Array.isArray(lead.categories) ? (lead.categories as string[]) : [];
    const catOverlap = categories.length
      ? lCats.filter(c => categories.map(x => x.toLowerCase()).includes((c as string).toLowerCase())).length / Math.max(categories.length, 1)
      : 0.5;
    const catScore = Math.min(100, 30 + catOverlap * 70);

    const lLang = (lead.language as string) ?? "ar";
    const langScore = lLang === language ? 100 : 50;

    const lRate = Number(lead.indicative_rate ?? lead.rate_min ?? 0);
    const budgetScore = !lRate ? 50 : (lRate <= budget ? 100 : budget / lRate * 80);

    const avail = lead.availability as string | null;
    const availScore = avail === "available" ? 100 : avail === "tentative" ? 70 : 50;

    const mawthooq = lead.mawthooq_status as string;
    const complianceScore = mawthooq === "verified" ? 100 : mawthooq === "failed" ? 0 : 55;

    const total = Math.round(catScore * 0.3 + langScore * 0.15 + budgetScore * 0.25 + availScore * 0.1 + complianceScore * 0.2);

    const reasons: string[] = [];
    if (catScore >= 70) reasons.push(`Category match: ${lCats.join(", ")}`);
    if (langScore >= 100) reasons.push(`Language: ${lLang}`);
    if (budgetScore >= 80) reasons.push(`Rate within budget`);
    if (complianceScore >= 100) reasons.push(`Mawthooq verified`);

    const missing: string[] = [];
    if (mawthooq !== "verified") missing.push("Mawthooq verification");
    if (!lead.opted_in) missing.push("Creator opt-in");
    if (!avail) missing.push("Availability confirmation");

    scored.push({ lead, score: total, reasons, missing });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  const entries: ShortlistEntry[] = [];
  for (const { lead, score, reasons, missing } of top) {
    const id = randomUUID();
    try {
      await query(
        `INSERT INTO campaign_shortlists(id,campaign_id,creator_lead_id,score,reasons,missing_evidence,status)
         VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,'suggested')
         ON CONFLICT(campaign_id,creator_lead_id) DO UPDATE SET score=$4,reasons=$5::jsonb,missing_evidence=$6::jsonb,updated_at=now()
         RETURNING id`,
        [id, campaignId, lead.id as string, score, JSON.stringify(reasons), JSON.stringify(missing)],
      );
      entries.push({
        id,
        campaignId,
        creatorLeadId: lead.id as string,
        creatorName: lead.name as string,
        score,
        reasons,
        missingEvidence: missing,
        status: "suggested",
        createdAt: new Date().toISOString(),
      });
    } catch {
      // skip on error
    }
  }

  return entries;
}

export async function listShortlist(campaignId: string): Promise<ShortlistEntry[]> {
  const result = await query<Record<string, unknown>>(
    `SELECT s.*, gl.name AS creator_name FROM campaign_shortlists s
     JOIN growth_leads gl ON gl.id=s.creator_lead_id
     WHERE s.campaign_id=$1 ORDER BY s.score DESC`,
    [campaignId],
  );
  return result.rows.map(r => ({
    id: r.id as string,
    campaignId: r.campaign_id as string,
    creatorLeadId: r.creator_lead_id as string,
    creatorName: r.creator_name as string,
    score: Number(r.score),
    reasons: Array.isArray(r.reasons) ? r.reasons as string[] : [],
    missingEvidence: Array.isArray(r.missing_evidence) ? r.missing_evidence as string[] : [],
    status: r.status as string,
    approvedBy: r.approved_by as string | undefined,
    approvedAt: r.approved_at ? new Date(r.approved_at as string).toISOString() : undefined,
    createdAt: new Date(r.created_at as string).toISOString(),
  }));
}

// ─── Do Not Contact guard ───

export async function isDoNotContact(leadId: string): Promise<boolean> {
  const result = await query<{ do_not_contact: boolean }>(
    "SELECT do_not_contact FROM growth_leads WHERE id=$1",
    [leadId],
  );
  return result.rows[0]?.do_not_contact ?? false;
}

// ─── Regulatory source tracking ───

export const REGULATORY_SOURCES_REVIEWED = {
  mawthooq: {
    description: "Saudi Electronic Advertising Certification (موثوق) — licence for electronic advertising activity, administered by the Ministry of Commerce under the Electronic Advertising Regulation (نظام الإعلان الإلكتروني)",
    officialUrl: "https://mc.gov.sa",
    registryUrl: "https://elan.mc.gov.sa",
    status: "unresolved" as const,
    reviewDate: "2026-12-07",
    note: "Mawthooq certification is required for any person or entity engaged in electronic advertising in Saudi Arabia. The registry is at elan.mc.gov.sa. Official source not reachable from this build environment — routed to manual review. Operator must verify applicability per creator, publishing account, and advertising activity before campaign activation. Individual verification is manual.",
  },
  paidPromotionDisclosure: {
    description: "Paid promotion disclosure requirement under the Electronic Advertising Regulation (نظام الإعلان الإلكتروني) — Ministry of Commerce, not the Capital Markets Authority",
    officialUrl: "https://mc.gov.sa",
    status: "unresolved" as const,
    reviewDate: "2026-12-07",
    note: "Paid advertising content (including influencer/creator sponsorships) must carry clear disclosure per the Ministry of Commerce Electronic Advertising Regulation. This is NOT under the CMA, which regulates securities and financial markets. Disclosure requirements apply to livestream sponsorships, product placements, and paid endorsements. Individual verification is manual.",
  },
  commercialRegistration: {
    description: "Saudi Commercial Registration (السجل التجاري) verification via Ministry of Commerce",
    officialUrl: "https://mc.gov.sa",
    status: "unresolved" as const,
    reviewDate: "2026-12-07",
    note: "Official lookup API status unverified. Manual verification required for sponsor businesses. Individual verification is manual.",
  },
  pdpl: {
    description: "Saudi Personal Data Protection Law (PDPL) administered by SDAIA",
    officialUrl: "https://sdaia.gov.sa",
    status: "unresolved" as const,
    reviewDate: "2026-12-07",
    note: "Contact data handling requires lawful basis. Outreach requires opt-in or legitimate interest assessment. Official source not reachable from build environment. Manual review required. Individual verification is manual.",
  },
};
