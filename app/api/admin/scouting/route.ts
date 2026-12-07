import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { query } from "@/lib/db";
import {
  updateScoutLead,
  importLeads,
  createVerification,
  reviewVerification,
  invalidateVerification,
  listVerifications,
  createEligibilityCheck,
  reviewEligibilityCheck,
  checkCampaignReleasable,
  invalidateEligibilityChecks,
  listEligibilityChecks,
  shortlistCreators,
  listShortlist,
  isDoNotContact,
  type CsvLeadRow,
  type ScoutLeadStatus,
  REGULATORY_SOURCES_REVIEWED,
} from "@/lib/scouting";
import {
  createGrowthLead,
  listGrowthLeads,
  createOutreachDraft,
  updateOutreach,
  listGrowthOutreach,
} from "@/lib/growth-engine";

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== "admin") return null;
  return session;
}

// ─── Schemas ───

const updateLeadSchema = z.object({
  action: z.literal("updateScoutLead"),
  id: z.string().uuid(),
  status: z.enum(["discovered", "ready_for_review", "contacted", "interested", "approved", "declined", "do_not_contact"]).optional(),
  doNotContact: z.boolean().optional(),
  doNotContactReason: z.string().max(500).optional(),
  optedIn: z.boolean().optional(),
  approvalReason: z.string().max(500).optional(),
  indicativeBudget: z.number().nonnegative().optional(),
  confirmedBudget: z.number().nonnegative().optional(),
  campaignObjective: z.string().max(500).optional(),
  campaignTiming: z.string().max(200).optional(),
  decisionMaker: z.string().max(200).optional(),
  indicativeRate: z.number().nonnegative().optional(),
  availability: z.string().max(100).optional(),
  representativeName: z.string().max(200).optional(),
  representativeContact: z.string().max(200).optional(),
  commercialRegistration: z.string().max(100).optional(),
});

const importSchema = z.object({
  action: z.literal("importLeads"),
  fileName: z.string().min(1).max(200),
  rows: z.array(z.object({
    side: z.enum(["creator", "brand"]),
    name: z.string().min(1).max(200),
    handle: z.string().max(200).optional(),
    platform: z.string().min(1).max(50),
    profileUrl: z.string().url().optional(),
    source: z.string().max(50).optional(),
    sourceDate: z.string().max(20).optional(),
    city: z.string().max(100).optional(),
    categories: z.array(z.string().max(60)).max(12).optional(),
    website: z.string().max(500).optional(),
    contactChannel: z.string().max(100).optional(),
    contactReason: z.string().max(500).optional(),
    language: z.string().max(5).optional(),
    indicativeBudget: z.number().nonnegative().optional(),
    indicativeRate: z.number().nonnegative().optional(),
    commercialRegistration: z.string().max(100).optional(),
  })).min(1).max(500),
});

const createVerifSchema = z.object({
  action: z.literal("createVerification"),
  organizationId: z.string().uuid().optional(),
  leadId: z.string().uuid().optional(),
  checkType: z.enum(["identity", "account_control", "representative_authority", "commercial_registration", "business_verification", "mawthooq_licence", "mawthooq_applicability", "budget_authority"]),
  subjectAccount: z.string().max(500).optional(),
  subjectPlatform: z.string().max(50).optional(),
});

const reviewVerifSchema = z.object({
  action: z.literal("reviewVerification"),
  id: z.string().uuid(),
  status: z.enum(["verified", "failed", "not_applicable", "expired", "needs_recheck"]),
  summary: z.string().max(2000).optional(),
  source: z.string().max(500).optional(),
  notApplicableReason: z.string().max(500).optional(),
  expiresAt: z.string().optional(),
  recheckDate: z.string().optional(),
});

const invalidateVerifSchema = z.object({
  action: z.literal("invalidateVerification"),
  id: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

const createEligSchema = z.object({
  action: z.literal("createEligibilityCheck"),
  campaignId: z.string().uuid(),
  dealId: z.string().uuid().optional(),
  checkType: z.enum(["mawthooq_licence", "product_category", "platform_disclosure", "confirmed_budget", "content_usage_rights", "sponsor_verification", "creator_verification", "representative_authority"]),
  targetOrgId: z.string().uuid().optional(),
  targetLeadId: z.string().uuid().optional(),
  targetAccount: z.string().max(500).optional(),
  blocking: z.boolean().optional(),
});

const reviewEligSchema = z.object({
  action: z.literal("reviewEligibilityCheck"),
  id: z.string().uuid(),
  status: z.enum(["passed", "failed", "waived", "expired", "needs_recheck"]),
  summary: z.string().max(2000).optional(),
  source: z.string().max(500).optional(),
  partyVerificationId: z.string().uuid().optional(),
  expiresAt: z.string().optional(),
  recheckDate: z.string().optional(),
});

const checkReleaseSchema = z.object({
  action: z.literal("checkRelease"),
  campaignId: z.string().uuid(),
});

const invalidateEligSchema = z.object({
  action: z.literal("invalidateEligibility"),
  campaignId: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

const shortlistSchema = z.object({
  action: z.literal("shortlistCreators"),
  campaignId: z.string().uuid(),
  budget: z.number().positive(),
  categories: z.array(z.string().max(60)).max(12).default([]),
  language: z.string().max(5).default("ar"),
  limit: z.number().int().min(1).max(10).default(3),
});

const draftOutreachSchema = z.object({
  action: z.literal("draftOutreach"),
  leadId: z.string().uuid(),
  channel: z.enum(["tiktok", "email", "whatsapp", "linkedin", "manual"]).default("manual"),
});

const approveOutreachSchema = z.object({
  action: z.literal("approveOutreach"),
  id: z.string().uuid(),
});

const recordReplySchema = z.object({
  action: z.literal("recordReply"),
  id: z.string().uuid(),
  status: z.enum(["replied", "declined", "failed"]),
});

const bodySchema = z.discriminatedUnion("action", [
  updateLeadSchema, importSchema,
  createVerifSchema, reviewVerifSchema, invalidateVerifSchema,
  createEligSchema, reviewEligSchema, checkReleaseSchema, invalidateEligSchema,
  shortlistSchema, draftOutreachSchema, approveOutreachSchema, recordReplySchema,
]);

// ─── GET: workspace dashboard ───

export async function GET(request: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const url = new URL(request.url);
  const view = url.searchParams.get("view");

  if (view === "regulatory") {
    return NextResponse.json({ data: REGULATORY_SOURCES_REVIEWED });
  }

  if (view === "verifications") {
    const orgId = url.searchParams.get("organizationId");
    const leadId = url.searchParams.get("leadId");
    const verifications = await listVerifications({ organizationId: orgId ?? undefined, leadId: leadId ?? undefined });
    return NextResponse.json({ data: verifications });
  }

  if (view === "eligibility") {
    const campaignId = url.searchParams.get("campaignId");
    if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
    const checks = await listEligibilityChecks(campaignId);
    return NextResponse.json({ data: checks });
  }

  if (view === "shortlist") {
    const campaignId = url.searchParams.get("campaignId");
    if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
    const entries = await listShortlist(campaignId);
    return NextResponse.json({ data: entries });
  }

  if (view === "release") {
    const campaignId = url.searchParams.get("campaignId");
    if (!campaignId) return NextResponse.json({ error: "campaignId required" }, { status: 400 });
    const result = await checkCampaignReleasable(campaignId);
    return NextResponse.json({ data: result });
  }

  // Default: leads + outreach workspace
  const leads = await listGrowthLeads();
  const outreach = await listGrowthOutreach();

  const sponsorLeads = leads.filter(l => l.side === "brand");
  const creatorLeads = leads.filter(l => l.side === "creator");

  return NextResponse.json({
    data: {
      sponsors: sponsorLeads,
      creators: creatorLeads,
      outreach,
      counts: {
        sponsors: sponsorLeads.length,
        creators: creatorLeads.length,
        outreach: outreach.length,
      },
    },
  });
}

// ─── POST: all actions ───

export async function POST(request: Request) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid scouting action", details: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;

  try {
    switch (input.action) {
      case "updateScoutLead": {
        if (input.doNotContact) {
          input.status = "do_not_contact" as ScoutLeadStatus;
        }
        const result = await updateScoutLead(input.id, {
          ...input,
          approvedBy: input.status === "approved" ? session.id : undefined,
        });
        if (!result) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
        await writeAuditLog(session, "scout_update_lead", "growth_lead", input.id, null, { status: input.status });
        return NextResponse.json({ data: result });
      }

      case "importLeads": {
        const result = await importLeads(input.rows as CsvLeadRow[], session.id, input.fileName);
        await writeAuditLog(session, "scout_import", "growth_import", result.id, null, {
          created: result.createdCount, duplicates: result.duplicateCount, errors: result.errorCount,
        });
        return NextResponse.json({ data: result }, { status: 201 });
      }

      case "createVerification": {
        const result = await createVerification(input);
        await writeAuditLog(session, "scout_create_verification", "party_verification", result.id, null, { checkType: input.checkType });
        return NextResponse.json({ data: result }, { status: 201 });
      }

      case "reviewVerification": {
        const result = await reviewVerification(input.id, session.id, input.status, {
          summary: input.summary,
          source: input.source,
          notApplicableReason: input.notApplicableReason,
          expiresAt: input.expiresAt,
          recheckDate: input.recheckDate,
        });
        if (!result) return NextResponse.json({ error: "Verification not found" }, { status: 404 });
        await writeAuditLog(session, "scout_review_verification", "party_verification", input.id, null, { status: input.status });
        return NextResponse.json({ data: result });
      }

      case "invalidateVerification": {
        await invalidateVerification(input.id, input.reason);
        await writeAuditLog(session, "scout_invalidate_verification", "party_verification", input.id, null, { reason: input.reason });
        return NextResponse.json({ data: { invalidated: true } });
      }

      case "createEligibilityCheck": {
        const result = await createEligibilityCheck(input);
        await writeAuditLog(session, "scout_create_eligibility", "eligibility_check", result.id, null, { checkType: input.checkType });
        return NextResponse.json({ data: result }, { status: 201 });
      }

      case "reviewEligibilityCheck": {
        const result = await reviewEligibilityCheck(input.id, session.id, input.status, {
          summary: input.summary,
          source: input.source,
          partyVerificationId: input.partyVerificationId,
          expiresAt: input.expiresAt,
          recheckDate: input.recheckDate,
        });
        if (!result) return NextResponse.json({ error: "Eligibility check not found" }, { status: 404 });
        await writeAuditLog(session, "scout_review_eligibility", "eligibility_check", input.id, null, { status: input.status });
        return NextResponse.json({ data: result });
      }

      case "checkRelease": {
        const result = await checkCampaignReleasable(input.campaignId);
        return NextResponse.json({ data: result });
      }

      case "invalidateEligibility": {
        const count = await invalidateEligibilityChecks(input.campaignId, input.reason);
        await writeAuditLog(session, "scout_invalidate_eligibility", "campaign", input.campaignId, null, { reason: input.reason, count });
        return NextResponse.json({ data: { invalidated: count } });
      }

      case "shortlistCreators": {
        const entries = await shortlistCreators(input.campaignId, input.budget, input.categories, input.language, input.limit);
        await writeAuditLog(session, "scout_shortlist", "campaign", input.campaignId, null, { count: entries.length });
        return NextResponse.json({ data: entries });
      }

      case "draftOutreach": {
        const dnc = await isDoNotContact(input.leadId);
        if (dnc) {
          return NextResponse.json({ error: "Lead is marked Do Not Contact" }, { status: 403 });
        }
        const result = await createOutreachDraft(input.leadId, input.channel);
        await writeAuditLog(session, "scout_draft_outreach", "growth_outreach", result.id, null, { leadId: input.leadId });
        return NextResponse.json({ data: result }, { status: 201 });
      }

      case "approveOutreach": {
        // Check DNC on the lead linked to this outreach
        const outreachRow = await query<{ lead_id: string }>("SELECT lead_id FROM growth_outreach WHERE id=$1", [input.id]);
        if (!outreachRow.rows[0]) return NextResponse.json({ error: "Outreach not found" }, { status: 404 });
        const dnc = await isDoNotContact(outreachRow.rows[0].lead_id);
        if (dnc) {
          return NextResponse.json({ error: "Lead is marked Do Not Contact — cannot approve outreach" }, { status: 403 });
        }
        const result = await updateOutreach(input.id, "approved", session.id);
        if (!result) return NextResponse.json({ error: "Outreach not found" }, { status: 404 });
        await writeAuditLog(session, "scout_approve_outreach", "growth_outreach", input.id, null, { status: "approved" });
        return NextResponse.json({ data: result });
      }

      case "recordReply": {
        const result = await updateOutreach(input.id, input.status, session.id);
        if (!result) return NextResponse.json({ error: "Outreach not found" }, { status: 404 });
        // If replied, update lead to interested (requires explicit reply)
        if (input.status === "replied") {
          const outreachRow = await query<{ lead_id: string }>("SELECT lead_id FROM growth_outreach WHERE id=$1", [input.id]);
          if (outreachRow.rows[0]) {
            await updateScoutLead(outreachRow.rows[0].lead_id, { status: "interested" });
          }
        }
        await writeAuditLog(session, "scout_record_reply", "growth_outreach", input.id, null, { status: input.status });
        return NextResponse.json({ data: result });
      }
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Scouting action failed" }, { status: 500 });
  }
}
