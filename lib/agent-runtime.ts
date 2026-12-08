import { query } from "./db";

export type AgentType = "scout_a" | "dealmaker_b" | "assurance_c" | "matching" | "maintenance" | "orchestrator";
export type JobStatus = "pending" | "running" | "completed" | "failed" | "cancelled";

export type AgentJob = {
  id: string;
  agentType: AgentType;
  jobType: string;
  status: JobStatus;
  priority: number;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  retryCount: number;
  maxRetries: number;
  idempotencyKey: string | null;
  inputData: Record<string, unknown>;
  outputData: Record<string, unknown>;
  apiCallsUsed: number;
  tokensUsed: number;
  createdAt: string;
};

export type AgentSchedule = {
  id: string;
  agentType: string;
  scheduleName: string;
  cronExpression: string;
  timezone: string;
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  maxConcurrent: number;
  budgetLimitDaily: number;
  apiCallsToday: number;
  pausedAt: string | null;
  pausedReason: string | null;
};

function rowToJob(r: Record<string, unknown>): AgentJob {
  return {
    id: r.id as string,
    agentType: r.agent_type as AgentType,
    jobType: r.job_type as string,
    status: r.status as JobStatus,
    priority: Number(r.priority),
    startedAt: r.started_at ? String(r.started_at) : null,
    completedAt: r.completed_at ? String(r.completed_at) : null,
    errorMessage: r.error_message as string | null,
    retryCount: Number(r.retry_count),
    maxRetries: Number(r.max_retries),
    idempotencyKey: r.idempotency_key as string | null,
    inputData: (r.input_data as Record<string, unknown>) ?? {},
    outputData: (r.output_data as Record<string, unknown>) ?? {},
    apiCallsUsed: Number(r.api_calls_used),
    tokensUsed: Number(r.tokens_used),
    createdAt: String(r.created_at),
  };
}

export async function enqueueJob(params: {
  agentType: AgentType;
  jobType: string;
  priority?: number;
  inputData?: Record<string, unknown>;
  idempotencyKey?: string;
  maxRetries?: number;
  createdBy?: string;
}): Promise<AgentJob> {
  if (params.idempotencyKey) {
    const existing = await query<Record<string, unknown>>(
      "SELECT * FROM agent_jobs WHERE idempotency_key = $1",
      [params.idempotencyKey],
    );
    if (existing.rows[0]) return rowToJob(existing.rows[0]);
  }

  const result = await query<Record<string, unknown>>(
    `INSERT INTO agent_jobs (agent_type, job_type, priority, input_data, idempotency_key, max_retries, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      params.agentType,
      params.jobType,
      params.priority ?? 5,
      JSON.stringify(params.inputData ?? {}),
      params.idempotencyKey ?? null,
      params.maxRetries ?? 3,
      params.createdBy ?? null,
    ],
  );
  return rowToJob(result.rows[0]);
}

export async function claimNextJob(agentType: AgentType): Promise<AgentJob | null> {
  const result = await query<Record<string, unknown>>(
    `UPDATE agent_jobs
     SET status = 'running', started_at = now(), updated_at = now()
     WHERE id = (
       SELECT id FROM agent_jobs
       WHERE agent_type = $1 AND status = 'pending'
       ORDER BY priority DESC, created_at ASC
       LIMIT 1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING *`,
    [agentType],
  );
  return result.rows[0] ? rowToJob(result.rows[0]) : null;
}

export async function completeJob(
  jobId: string,
  outputData: Record<string, unknown>,
  metrics?: { apiCallsUsed?: number; tokensUsed?: number },
): Promise<void> {
  await query(
    `UPDATE agent_jobs
     SET status = 'completed', completed_at = now(), output_data = $2,
         api_calls_used = COALESCE($3, api_calls_used),
         tokens_used = COALESCE($4, tokens_used),
         updated_at = now()
     WHERE id = $1`,
    [jobId, JSON.stringify(outputData), metrics?.apiCallsUsed ?? null, metrics?.tokensUsed ?? null],
  );
}

export async function failJob(jobId: string, error: string): Promise<void> {
  await query(
    `UPDATE agent_jobs
     SET status = CASE
       WHEN retry_count < max_retries THEN 'pending'
       ELSE 'failed'
     END,
     error_message = $2,
     retry_count = retry_count + 1,
     next_retry_at = CASE
       WHEN retry_count < max_retries THEN now() + (interval '1 minute' * power(2, retry_count))
       ELSE NULL
     END,
     updated_at = now()
     WHERE id = $1`,
    [jobId, error],
  );
}

export async function recordRun(params: {
  jobId: string;
  agentType: AgentType;
  status: "running" | "completed" | "failed" | "timeout";
  metrics?: {
    entitiesDiscovered?: number;
    entitiesQualified?: number;
    entitiesSkipped?: number;
    errorsEncountered?: number;
    durationMs?: number;
  };
  logEntries?: unknown[];
}): Promise<string> {
  const result = await query<{ id: string }>(
    `INSERT INTO agent_runs (job_id, agent_type, status, entities_discovered, entities_qualified,
     entities_skipped, errors_encountered, duration_ms, log_entries, completed_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $3 != 'running' THEN now() ELSE NULL END)
     RETURNING id`,
    [
      params.jobId,
      params.agentType,
      params.status,
      params.metrics?.entitiesDiscovered ?? 0,
      params.metrics?.entitiesQualified ?? 0,
      params.metrics?.entitiesSkipped ?? 0,
      params.metrics?.errorsEncountered ?? 0,
      params.metrics?.durationMs ?? null,
      JSON.stringify(params.logEntries ?? []),
    ],
  );
  return result.rows[0].id;
}

export async function checkBudget(agentType: AgentType): Promise<{ allowed: boolean; remaining: number }> {
  const result = await query<Record<string, unknown>>(
    `SELECT budget_limit_daily, api_calls_today, budget_reset_at
     FROM agent_schedules WHERE agent_type = $1 AND enabled = true LIMIT 1`,
    [agentType],
  );
  if (!result.rows[0]) return { allowed: true, remaining: 100 };
  const limit = Number(result.rows[0].budget_limit_daily);
  const used = Number(result.rows[0].api_calls_today);
  const resetAt = new Date(String(result.rows[0].budget_reset_at));
  if (resetAt < new Date(new Date().toDateString())) {
    await query(
      "UPDATE agent_schedules SET api_calls_today = 0, budget_reset_at = now() WHERE agent_type = $1",
      [agentType],
    );
    return { allowed: true, remaining: limit };
  }
  return { allowed: used < limit, remaining: Math.max(0, limit - used) };
}

export async function incrementBudgetUsage(agentType: AgentType, calls: number = 1): Promise<void> {
  await query(
    "UPDATE agent_schedules SET api_calls_today = api_calls_today + $2 WHERE agent_type = $1",
    [agentType, calls],
  );
}

export async function listJobs(filters?: {
  agentType?: AgentType;
  status?: JobStatus;
  limit?: number;
}): Promise<AgentJob[]> {
  const conditions: string[] = [];
  const vals: unknown[] = [];
  if (filters?.agentType) {
    vals.push(filters.agentType);
    conditions.push(`agent_type = $${vals.length}`);
  }
  if (filters?.status) {
    vals.push(filters.status);
    conditions.push(`status = $${vals.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const limit = filters?.limit ?? 50;
  vals.push(limit);
  const result = await query<Record<string, unknown>>(
    `SELECT * FROM agent_jobs ${where} ORDER BY created_at DESC LIMIT $${vals.length}`,
    vals,
  );
  return result.rows.map(rowToJob);
}

export async function getSchedules(agentType?: AgentType): Promise<AgentSchedule[]> {
  const result = agentType
    ? await query<Record<string, unknown>>(
        "SELECT * FROM agent_schedules WHERE agent_type = $1 ORDER BY schedule_name",
        [agentType],
      )
    : await query<Record<string, unknown>>("SELECT * FROM agent_schedules ORDER BY agent_type, schedule_name");
  return result.rows.map((r) => ({
    id: r.id as string,
    agentType: r.agent_type as string,
    scheduleName: r.schedule_name as string,
    cronExpression: r.cron_expression as string,
    timezone: r.timezone as string,
    enabled: r.enabled as boolean,
    lastRunAt: r.last_run_at ? String(r.last_run_at) : null,
    nextRunAt: r.next_run_at ? String(r.next_run_at) : null,
    maxConcurrent: Number(r.max_concurrent),
    budgetLimitDaily: Number(r.budget_limit_daily),
    apiCallsToday: Number(r.api_calls_today),
    pausedAt: r.paused_at ? String(r.paused_at) : null,
    pausedReason: r.paused_reason as string | null,
  }));
}
