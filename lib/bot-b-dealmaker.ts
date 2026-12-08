import { query } from "./db";
import { AgentJob, completeJob, failJob, recordRun, incrementBudgetUsage } from "./agent-runtime";
import { shouldExecute } from "./orchestrator";
import { checkSendEligibility, sendMessage } from "./communication";

export type ProposalDraft = {
  prospectId: string;
  prospectName: string;
  proposalType: "sponsorship" | "co_sponsorship" | "partnership";
  packageSummary: string;
  estimatedValue: number;
  currency: string;
  deliverables: string[];
  timeline: string;
  uniqueSellingPoints: string[];
};

export type NegotiationState = {
  pipelineEntryId: string;
  currentOffer: number;
  counterOffer: number | null;
  concessions: string[];
  deadlines: { item: string; date: string }[];
  authorityLimit: number;
  requiresHumanApproval: boolean;
};

const AUTHORITY_LIMITS = {
  maxSponsorshipAmount: 500_000,
  maxDiscountPct: 15,
  requireHumanAbove: 100_000,
  maxOutreachPerDay: 20,
};

async function getAuthorityLimits(): Promise<typeof AUTHORITY_LIMITS> {
  const { rows } = await query<{ config_value: unknown }>(
    "SELECT config_value FROM orchestrator_state WHERE config_key = 'authority_limits'",
  );
  if (!rows[0]) return AUTHORITY_LIMITS;
  const val = rows[0].config_value as Record<string, number>;
  return {
    maxSponsorshipAmount: val.max_sponsorship_amount ?? AUTHORITY_LIMITS.maxSponsorshipAmount,
    maxDiscountPct: val.max_discount_pct ?? AUTHORITY_LIMITS.maxDiscountPct,
    requireHumanAbove: val.require_human_above ?? AUTHORITY_LIMITS.requireHumanAbove,
    maxOutreachPerDay: val.max_outreach_per_day ?? AUTHORITY_LIMITS.maxOutreachPerDay,
  };
}

async function generateProposal(prospectId: string): Promise<ProposalDraft | null> {
  const { rows: prospects } = await query<Record<string, unknown>>(
    "SELECT * FROM prospect_crm WHERE id = $1 AND crm_status IN ('qualified','contact_eligible')",
    [prospectId],
  );
  if (!prospects[0]) return null;

  const p = prospects[0];
  const signals = (p.commercial_signals as string[]) ?? [];
  const score = Number(p.opportunity_score ?? 50);

  const baseValue = score >= 80 ? 50_000 : score >= 60 ? 25_000 : 10_000;

  const deliverables: string[] = [];
  if (signals.includes("sponsorship_mention") || signals.includes("brand_mention")) {
    deliverables.push("Logo placement on event materials");
    deliverables.push("Social media mention package");
  }
  deliverables.push("Brand presence in campaign content");
  deliverables.push("Post-campaign analytics report");

  return {
    prospectId: p.id as string,
    prospectName: p.entity_name as string,
    proposalType: "sponsorship",
    packageSummary: `Tailored sponsorship package for ${p.entity_name} — ${(p.industry as string) ?? "general"} sector`,
    estimatedValue: baseValue,
    currency: "SAR",
    deliverables,
    timeline: "3 months",
    uniqueSellingPoints: [
      "AI-matched audience alignment",
      "Real-time campaign analytics",
      "Verified deliverable completion",
    ],
  };
}

async function prepareBatchProposals(params: {
  limit?: number;
}): Promise<{ prepared: number; skipped: number; proposals: ProposalDraft[] }> {
  const limit = params.limit ?? 10;
  let prepared = 0;
  let skipped = 0;
  const proposals: ProposalDraft[] = [];

  const { rows: prospects } = await query<Record<string, unknown>>(
    `SELECT id FROM prospect_crm
     WHERE crm_status = 'qualified'
     ORDER BY opportunity_score DESC
     LIMIT $1`,
    [limit],
  );

  for (const row of prospects) {
    const proposal = await generateProposal(row.id as string);
    if (proposal) {
      proposals.push(proposal);
      prepared++;
      await query(
        `UPDATE prospect_crm SET crm_status = 'contact_eligible', updated_at = now()
         WHERE id = $1 AND crm_status = 'qualified'`,
        [row.id],
      );
    } else {
      skipped++;
    }
  }

  return { prepared, skipped, proposals };
}

async function sendProposals(params: {
  limit?: number;
}): Promise<{ sent: number; blocked: number; errors: string[] }> {
  const limit = params.limit ?? 5;
  const limits = await getAuthorityLimits();
  let sent = 0;
  let blocked = 0;
  const errors: string[] = [];

  const { rows: todaySent } = await query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM communication_messages
     WHERE created_at > CURRENT_DATE AND channel = 'email' AND status != 'blocked'`,
  );
  const dailySent = Number(todaySent[0]?.cnt ?? 0);
  if (dailySent >= limits.maxOutreachPerDay) {
    return { sent: 0, blocked: 0, errors: ["Daily outreach limit reached"] };
  }

  const { rows: prospects } = await query<Record<string, unknown>>(
    `SELECT * FROM prospect_crm
     WHERE crm_status = 'contact_eligible' AND contact_email IS NOT NULL
     ORDER BY opportunity_score DESC
     LIMIT $1`,
    [limit],
  );

  for (const p of prospects) {
    const eligibility = await checkSendEligibility(p.id as string, "email");
    if (!eligibility.eligible) {
      blocked++;
      errors.push(`${p.entity_name}: ${eligibility.blocked}`);
      continue;
    }

    const proposal = await generateProposal(p.id as string);
    if (!proposal) { blocked++; continue; }

    if (proposal.estimatedValue > limits.requireHumanAbove) {
      blocked++;
      errors.push(`${p.entity_name}: Value ${proposal.estimatedValue} SAR exceeds autonomous authority — requires human approval`);
      continue;
    }

    const result = await sendMessage({
      recipientId: p.id as string,
      recipientType: "prospect",
      channel: "email",
      subject: `Sponsorship Opportunity — ${proposal.packageSummary}`,
      body: formatProposalEmail(proposal),
      senderIdentity: "SponsorLoop",
    });

    if (result.sent) {
      sent++;
      await query(
        "UPDATE prospect_crm SET crm_status = 'invited', updated_at = now() WHERE id = $1",
        [p.id],
      );
    } else {
      blocked++;
      if (result.blocked) errors.push(`${p.entity_name}: ${result.blocked}`);
    }
  }

  return { sent, blocked, errors };
}

async function followUp(params: {
  limit?: number;
}): Promise<{ followed: number; skipped: number }> {
  const limit = params.limit ?? 10;
  let followed = 0;
  let skipped = 0;

  const { rows: entries } = await query<Record<string, unknown>>(
    `SELECT pe.*, pc.entity_name, pc.contact_email
     FROM pipeline_entries pe
     JOIN prospect_crm pc ON pc.id::text = pe.entity_id
     WHERE pe.stage = 'contacted'
     AND pe.updated_at < now() - interval '48 hours'
     ORDER BY pe.updated_at ASC
     LIMIT $1`,
    [limit],
  );

  for (const entry of entries) {
    if (!entry.contact_email) { skipped++; continue; }

    const eligibility = await checkSendEligibility(entry.entity_id as string, "email");
    if (!eligibility.eligible) { skipped++; continue; }

    const result = await sendMessage({
      recipientId: entry.entity_id as string,
      recipientType: "prospect",
      channel: "email",
      subject: "Following up — Sponsorship Opportunity",
      body: `Dear ${entry.entity_name},\n\nI wanted to follow up on the sponsorship opportunity we shared with you.\n\nWe'd love to discuss how we can help amplify your brand through our curated sponsorship network.\n\nBest regards,\nSponsorLoop Team`,
      senderIdentity: "SponsorLoop",
    });

    if (result.sent) followed++;
    else skipped++;
  }

  return { followed, skipped };
}

async function handleNegotiation(params: {
  pipelineEntryId: string;
  counterOffer?: number;
  concessions?: string[];
}): Promise<NegotiationState & { outcome: string }> {
  const limits = await getAuthorityLimits();

  const { rows: entries } = await query<Record<string, unknown>>(
    "SELECT * FROM pipeline_entries WHERE id = $1 AND stage = 'negotiating'",
    [params.pipelineEntryId],
  );
  if (!entries[0]) throw new Error("Pipeline entry not found or not in negotiation stage");

  const metadata = (entries[0].metadata as Record<string, unknown>) ?? {};
  const currentOffer = Number(metadata.current_offer ?? 0);
  const counterOffer = params.counterOffer ?? null;
  const concessions = params.concessions ?? [];

  let requiresHuman = false;
  let outcome = "continue_negotiation";

  if (counterOffer !== null) {
    if (counterOffer > limits.maxSponsorshipAmount) {
      requiresHuman = true;
      outcome = "exceeds_authority_limit";
    } else if (counterOffer > limits.requireHumanAbove) {
      requiresHuman = true;
      outcome = "requires_human_approval";
    } else {
      const discount = currentOffer > 0 ? ((currentOffer - counterOffer) / currentOffer) * 100 : 0;
      if (discount > limits.maxDiscountPct) {
        requiresHuman = true;
        outcome = "discount_exceeds_authority";
      } else {
        outcome = "counter_offer_within_authority";
      }
    }
  }

  await query(
    "UPDATE pipeline_entries SET metadata = metadata || $2, updated_at = now() WHERE id = $1",
    [params.pipelineEntryId, JSON.stringify({
      current_offer: counterOffer ?? currentOffer,
      concessions,
      requires_human: requiresHuman,
      last_negotiation_at: new Date().toISOString(),
    })],
  );

  return {
    pipelineEntryId: params.pipelineEntryId,
    currentOffer: counterOffer ?? currentOffer,
    counterOffer,
    concessions,
    deadlines: [],
    authorityLimit: limits.maxSponsorshipAmount,
    requiresHumanApproval: requiresHuman,
    outcome,
  };
}

function formatProposalEmail(proposal: ProposalDraft): string {
  return [
    `Dear ${proposal.prospectName},`,
    "",
    proposal.packageSummary,
    "",
    "What we offer:",
    ...proposal.deliverables.map(d => `  - ${d}`),
    "",
    `Estimated investment: ${proposal.estimatedValue.toLocaleString()} ${proposal.currency}`,
    `Timeline: ${proposal.timeline}`,
    "",
    "Why SponsorLoop:",
    ...proposal.uniqueSellingPoints.map(usp => `  - ${usp}`),
    "",
    "We'd love to discuss this opportunity further.",
    "",
    "Best regards,",
    "SponsorLoop Team",
  ].join("\n");
}

export async function executeBotB(job: AgentJob): Promise<void> {
  const startTime = Date.now();
  await recordRun({ jobId: job.id, agentType: "dealmaker_b", status: "running" });

  try {
    const decision = await shouldExecute("dealmaker_b");
    if (!decision.allowed) {
      await completeJob(job.id, { skipped: true, reason: decision.reason });
      await recordRun({
        jobId: job.id, agentType: "dealmaker_b", status: "completed",
        metrics: { durationMs: Date.now() - startTime },
        logEntries: [{ event: "skipped", reason: decision.reason }],
      });
      return;
    }

    let result: Record<string, unknown>;

    switch (job.jobType) {
      case "prepare_proposals": {
        const r = await prepareBatchProposals(job.inputData as Parameters<typeof prepareBatchProposals>[0]);
        result = { ...r, proposals: r.proposals.length };
        break;
      }
      case "send_proposals":
        result = await sendProposals(job.inputData as Parameters<typeof sendProposals>[0]);
        break;
      case "follow_up":
        result = await followUp(job.inputData as Parameters<typeof followUp>[0]);
        break;
      case "negotiate":
        result = await handleNegotiation(job.inputData as Parameters<typeof handleNegotiation>[0]);
        break;
      default:
        throw new Error(`Unknown job type for Bot B: ${job.jobType}`);
    }

    await incrementBudgetUsage("dealmaker_b", 1);

    await completeJob(job.id, {
      ...result, executedAt: new Date().toISOString(), jobType: job.jobType,
    });

    await recordRun({
      jobId: job.id, agentType: "dealmaker_b", status: "completed",
      metrics: { durationMs: Date.now() - startTime },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await failJob(job.id, message);
    await recordRun({
      jobId: job.id, agentType: "dealmaker_b", status: "failed",
      metrics: { errorsEncountered: 1, durationMs: Date.now() - startTime },
      logEntries: [{ event: "error", message }],
    });
  }
}
