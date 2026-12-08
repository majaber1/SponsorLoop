import { query } from "./db";
import { AgentJob, completeJob, failJob, recordRun, incrementBudgetUsage } from "./agent-runtime";
import { shouldExecute } from "./orchestrator";

export type DeliverableVerification = {
  deliverableId: string;
  agreementId: string;
  title: string;
  status: "pending" | "verified" | "failed" | "inconclusive";
  evidenceCount: number;
  verifiedEvidenceCount: number;
  issues: string[];
  verifiedAt: string | null;
};

export type ComplianceReport = {
  agreementId: string;
  totalDeliverables: number;
  verified: number;
  pending: number;
  failed: number;
  overdue: number;
  complianceRate: number;
  issues: Array<{ deliverableId: string; issue: string; severity: string }>;
};

async function verifyDeliverables(params: {
  agreementId?: string;
  limit?: number;
}): Promise<{ verified: number; failed: number; pending: number; issues: string[] }> {
  const limit = params.limit ?? 20;
  const issues: string[] = [];
  let verified = 0;
  let failed = 0;
  let pending = 0;

  const whereClause = params.agreementId
    ? "cd.agreement_id = $1 AND cd.status IN ('submitted','under_review')"
    : "cd.status IN ('submitted','under_review')";
  const vals: unknown[] = params.agreementId ? [params.agreementId, limit] : [limit];
  const limitIdx = vals.length;

  const { rows: deliverables } = await query<Record<string, unknown>>(
    `SELECT cd.*, a.title AS agreement_title
     FROM contractual_deliverables cd
     JOIN agreements a ON a.id = cd.agreement_id
     WHERE ${whereClause}
     ORDER BY cd.deadline ASC NULLS LAST
     LIMIT $${limitIdx}`,
    vals,
  );

  for (const d of deliverables) {
    const deliverableId = d.id as string;

    const { rows: evidence } = await query<Record<string, unknown>>(
      "SELECT * FROM campaign_evidence WHERE deliverable_id = $1 ORDER BY collection_timestamp DESC",
      [deliverableId],
    );

    if (evidence.length === 0) {
      pending++;
      if (d.deadline && new Date(d.deadline as string) < new Date()) {
        issues.push(`Deliverable "${d.title_en}" is overdue with no evidence submitted`);
        await query(
          "UPDATE contractual_deliverables SET status = 'pending', updated_at = now() WHERE id = $1",
          [deliverableId],
        );
      }
      continue;
    }

    let allVerified = true;
    let anyFailed = false;

    for (const e of evidence) {
      const verificationResult = await verifyEvidence(e);

      await query(
        `UPDATE campaign_evidence
         SET verification_result = $2, verification_method = $3,
             confidence_level = $4, verification_notes = $5,
             verified_at = now(), updated_at = now()
         WHERE id = $1`,
        [e.id, verificationResult.result, verificationResult.method,
         verificationResult.confidence, verificationResult.notes],
      );

      if (verificationResult.result !== "verified") allVerified = false;
      if (verificationResult.result === "failed") anyFailed = true;
    }

    if (allVerified) {
      verified++;
      await query(
        "UPDATE contractual_deliverables SET status = 'verified', completed_at = now(), updated_at = now() WHERE id = $1",
        [deliverableId],
      );
    } else if (anyFailed) {
      failed++;
      issues.push(`Deliverable "${d.title_en}" has failed evidence verification`);
      await query(
        "UPDATE contractual_deliverables SET status = 'rejected', updated_at = now() WHERE id = $1",
        [deliverableId],
      );
    } else {
      pending++;
    }
  }

  return { verified, failed, pending, issues };
}

async function verifyEvidence(evidence: Record<string, unknown>): Promise<{
  result: "verified" | "failed" | "inconclusive" | "manual_required";
  method: string;
  confidence: number;
  notes: string;
}> {
  const evidenceType = evidence.evidence_type as string;
  const source = evidence.source as string;
  const sourceUrl = evidence.source_url as string | null;

  if (evidenceType === "url" && sourceUrl) {
    try {
      const resp = await fetch(sourceUrl, { method: "HEAD", signal: AbortSignal.timeout(10_000) });
      if (resp.ok) {
        return { result: "verified", method: "url_accessibility_check", confidence: 70,
          notes: `URL accessible — HTTP ${resp.status}` };
      }
      return { result: "failed", method: "url_accessibility_check", confidence: 80,
        notes: `URL not accessible — HTTP ${resp.status}` };
    } catch {
      return { result: "inconclusive", method: "url_accessibility_check", confidence: 40,
        notes: "URL check failed — network error or timeout" };
    }
  }

  if (evidenceType === "screenshot" || evidenceType === "photo" || evidenceType === "video") {
    if (evidence.file_url && evidence.file_hash) {
      return { result: "verified", method: "file_integrity_check", confidence: 60,
        notes: "File present with integrity hash" };
    }
    return { result: "manual_required", method: "visual_content_review", confidence: 30,
      notes: "Visual evidence requires manual review" };
  }

  if (evidenceType === "analytics" || evidenceType === "report") {
    if (source === "platform" || source === "automated") {
      return { result: "verified", method: "platform_data_verification", confidence: 85,
        notes: `Data sourced from ${source} — high confidence` };
    }
    if (source === "self_reported") {
      return { result: "manual_required", method: "self_reported_review", confidence: 40,
        notes: "Self-reported data requires independent verification" };
    }
  }

  return { result: "manual_required", method: "default_manual_review", confidence: 30,
    notes: `Evidence type "${evidenceType}" requires manual review` };
}

async function generateComplianceReport(agreementId: string): Promise<ComplianceReport> {
  const { rows: deliverables } = await query<Record<string, unknown>>(
    "SELECT * FROM contractual_deliverables WHERE agreement_id = $1",
    [agreementId],
  );

  const issues: ComplianceReport["issues"] = [];
  let verified = 0;
  let pending = 0;
  let failedCount = 0;
  let overdue = 0;

  for (const d of deliverables) {
    const status = d.status as string;
    if (status === "verified" || status === "approved") verified++;
    else if (status === "rejected" || status === "disputed") {
      failedCount++;
      issues.push({ deliverableId: d.id as string,
        issue: `Deliverable "${d.title_en}" is ${status}`, severity: "high" });
    } else {
      pending++;
      if (d.deadline && new Date(d.deadline as string) < new Date()) {
        overdue++;
        issues.push({ deliverableId: d.id as string,
          issue: `Deliverable "${d.title_en}" is overdue (deadline: ${d.deadline})`,
          severity: status === "pending" ? "critical" : "medium" });
      }
    }
  }

  const total = deliverables.length;
  const complianceRate = total > 0 ? Math.round((verified / total) * 100) : 0;

  return { agreementId, totalDeliverables: total, verified, pending,
    failed: failedCount, overdue, complianceRate, issues };
}

async function checkOverdueDeliverables(): Promise<{
  overdue: number; disputesRaised: number; remediationSet: number;
}> {
  let overdue = 0;
  let disputesRaised = 0;
  let remediationSet = 0;

  const { rows } = await query<Record<string, unknown>>(
    `SELECT cd.*, a.id AS agreement_id
     FROM contractual_deliverables cd
     JOIN agreements a ON a.id = cd.agreement_id
     WHERE cd.deadline < CURRENT_DATE
     AND cd.status IN ('pending','submitted','under_review')
     AND a.status = 'active'`,
  );

  for (const d of rows) {
    overdue++;
    const daysOverdue = Math.floor(
      (Date.now() - new Date(d.deadline as string).getTime()) / (1000 * 60 * 60 * 24),
    );

    if (daysOverdue > 14) {
      const { rows: existingDispute } = await query<{ id: string }>(
        "SELECT id FROM disputes WHERE deliverable_id = $1 AND status NOT IN ('resolved','closed') LIMIT 1",
        [d.id],
      );
      if (!existingDispute[0]) {
        await query(
          `INSERT INTO disputes (agreement_id, deliverable_id, dispute_type, description, severity, status)
           VALUES ($1, $2, 'missing_deliverable', $3, $4, 'open')`,
          [d.agreement_id, d.id,
           `Deliverable "${d.title_en}" is ${daysOverdue} days overdue with no satisfactory evidence`,
           daysOverdue > 30 ? "critical" : "high"],
        );
        disputesRaised++;
      }
    } else if (daysOverdue > 3 && !d.remediation_deadline) {
      const remediationDate = new Date();
      remediationDate.setDate(remediationDate.getDate() + 7);
      await query(
        `UPDATE contractual_deliverables
         SET status = 'remediation', remediation_deadline = $2,
             remediation_notes = $3, updated_at = now()
         WHERE id = $1`,
        [d.id, remediationDate.toISOString().split("T")[0],
         `Auto-remediation: deliverable ${daysOverdue} days overdue`],
      );
      remediationSet++;
    }
  }

  return { overdue, disputesRaised, remediationSet };
}

export async function executeBotC(job: AgentJob): Promise<void> {
  const startTime = Date.now();
  await recordRun({ jobId: job.id, agentType: "assurance_c", status: "running" });

  try {
    const decision = await shouldExecute("assurance_c");
    if (!decision.allowed) {
      await completeJob(job.id, { skipped: true, reason: decision.reason });
      await recordRun({
        jobId: job.id, agentType: "assurance_c", status: "completed",
        metrics: { durationMs: Date.now() - startTime },
        logEntries: [{ event: "skipped", reason: decision.reason }],
      });
      return;
    }

    let result: Record<string, unknown>;

    switch (job.jobType) {
      case "verify_deliverables":
        result = await verifyDeliverables(job.inputData as Parameters<typeof verifyDeliverables>[0]);
        break;
      case "compliance_report": {
        const agreementId = (job.inputData as { agreementId: string }).agreementId;
        result = await generateComplianceReport(agreementId);
        break;
      }
      case "check_overdue":
        result = await checkOverdueDeliverables();
        break;
      default:
        throw new Error(`Unknown job type for Bot C: ${job.jobType}`);
    }

    await incrementBudgetUsage("assurance_c", 1);

    await completeJob(job.id, {
      ...result, executedAt: new Date().toISOString(), jobType: job.jobType,
    });

    await recordRun({
      jobId: job.id, agentType: "assurance_c", status: "completed",
      metrics: { durationMs: Date.now() - startTime },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await failJob(job.id, message);
    await recordRun({
      jobId: job.id, agentType: "assurance_c", status: "failed",
      metrics: { errorsEncountered: 1, durationMs: Date.now() - startTime },
      logEntries: [{ event: "error", message }],
    });
  }
}
