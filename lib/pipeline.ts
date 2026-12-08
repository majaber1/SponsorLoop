import { query } from "./db";

export const PIPELINE_STAGES = [
  "discovered", "qualified", "matched", "proposal_prepared",
  "contacted", "interested", "negotiating", "approval_pending",
  "agreement_signed", "campaign_active", "campaign_completed", "renewal",
] as const;

export type PipelineStage = typeof PIPELINE_STAGES[number];

export type PipelineEntry = {
  id: string;
  leadId: string | null;
  showcaseEntityId: string | null;
  organizationId: string | null;
  stage: PipelineStage;
  counterpartyId: string | null;
  counterpartyType: "organization" | "lead" | "showcase" | null;
  matchResultId: string | null;
  dealId: string | null;
  assignedAgent: string | null;
  lastAgentAction: string | null;
  lastAgentActionAt: string | null;
  nextAction: string | null;
  nextActionAt: string | null;
  followUpCount: number;
  createdAt: string;
  updatedAt: string;
};

function rowToEntry(r: Record<string, unknown>): PipelineEntry {
  return {
    id: r.id as string,
    leadId: r.lead_id as string | null,
    showcaseEntityId: r.showcase_entity_id as string | null,
    organizationId: r.organization_id as string | null,
    stage: r.stage as PipelineStage,
    counterpartyId: r.counterparty_id as string | null,
    counterpartyType: r.counterparty_type as PipelineEntry["counterpartyType"],
    matchResultId: r.match_result_id as string | null,
    dealId: r.deal_id as string | null,
    assignedAgent: r.assigned_agent as string | null,
    lastAgentAction: r.last_agent_action as string | null,
    lastAgentActionAt: r.last_agent_action_at ? String(r.last_agent_action_at) : null,
    nextAction: r.next_action as string | null,
    nextActionAt: r.next_action_at ? String(r.next_action_at) : null,
    followUpCount: Number(r.follow_up_count),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createPipelineEntry(params: {
  leadId?: string;
  showcaseEntityId?: string;
  organizationId?: string;
  stage?: PipelineStage;
  counterpartyId?: string;
  counterpartyType?: "organization" | "lead" | "showcase";
  matchResultId?: string;
  assignedAgent?: string;
  nextAction?: string;
  nextActionAt?: Date;
}): Promise<PipelineEntry> {
  const result = await query<Record<string, unknown>>(
    `INSERT INTO pipeline_entries (
      lead_id, showcase_entity_id, organization_id, stage,
      counterparty_id, counterparty_type, match_result_id,
      assigned_agent, next_action, next_action_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING *`,
    [
      params.leadId ?? null,
      params.showcaseEntityId ?? null,
      params.organizationId ?? null,
      params.stage ?? "discovered",
      params.counterpartyId ?? null,
      params.counterpartyType ?? null,
      params.matchResultId ?? null,
      params.assignedAgent ?? null,
      params.nextAction ?? null,
      params.nextActionAt ?? null,
    ],
  );
  return rowToEntry(result.rows[0]);
}

export async function advancePipeline(
  entryId: string,
  newStage: PipelineStage,
  agentAction?: string,
): Promise<PipelineEntry> {
  const result = await query<Record<string, unknown>>(
    `UPDATE pipeline_entries
     SET stage = $2, last_agent_action = $3, last_agent_action_at = now(), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [entryId, newStage, agentAction ?? null],
  );
  return rowToEntry(result.rows[0]);
}

export async function listPipeline(filters?: {
  stage?: PipelineStage;
  assignedAgent?: string;
  limit?: number;
}): Promise<PipelineEntry[]> {
  const conds: string[] = [];
  const vals: unknown[] = [];
  if (filters?.stage) {
    vals.push(filters.stage);
    conds.push(`stage = $${vals.length}`);
  }
  if (filters?.assignedAgent) {
    vals.push(filters.assignedAgent);
    conds.push(`assigned_agent = $${vals.length}`);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const lim = filters?.limit ?? 50;
  vals.push(lim);
  const result = await query<Record<string, unknown>>(
    `SELECT * FROM pipeline_entries ${where} ORDER BY updated_at DESC LIMIT $${vals.length}`,
    vals,
  );
  return result.rows.map(rowToEntry);
}

export async function getPipelineSummary(): Promise<Record<PipelineStage, number>> {
  const result = await query<{ stage: string; count: string }>(
    "SELECT stage, COUNT(*)::text AS count FROM pipeline_entries GROUP BY stage",
  );
  const summary = Object.fromEntries(PIPELINE_STAGES.map(s => [s, 0])) as Record<PipelineStage, number>;
  for (const row of result.rows) {
    if (row.stage in summary) {
      summary[row.stage as PipelineStage] = Number(row.count);
    }
  }
  return summary;
}
