import { query } from "./db";

export type OrchestratorConfig = {
  key: string;
  value: unknown;
  updatedBy: string | null;
  updatedAt: string;
};

export type BusinessTarget = {
  id: string;
  agentType: string;
  targetName: string;
  targetValue: number;
  currentValue: number;
  periodStart: string;
  periodEnd: string;
};

export type AgentPriority = {
  agentType: string;
  taskType: string;
  priority: number;
  reason: string;
  pendingCount: number;
};

export type OrchestratorDecision = {
  allowed: boolean;
  reason?: string;
};

export async function getConfig(key: string): Promise<unknown | null> {
  const { rows } = await query<{ config_value: unknown }>(
    "SELECT config_value FROM orchestrator_state WHERE config_key = $1",
    [key],
  );
  return rows[0]?.config_value ?? null;
}

export async function setConfig(key: string, value: unknown, updatedBy?: string): Promise<void> {
  await query(
    `INSERT INTO orchestrator_state (config_key, config_value, updated_by, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (config_key) DO UPDATE
     SET config_value = $2, updated_by = $3, updated_at = now()`,
    [key, JSON.stringify(value), updatedBy ?? null],
  );
}

export async function isEmergencyStopped(): Promise<boolean> {
  const val = await getConfig("emergency_stop");
  return val === true;
}

export async function setEmergencyStop(active: boolean, reason?: string): Promise<void> {
  await setConfig("emergency_stop", active);
  if (reason) await setConfig("emergency_stop_reason", reason);
  if (active) {
    await query(
      "UPDATE agent_schedules SET paused_at = now(), paused_reason = $1 WHERE paused_at IS NULL",
      [reason ?? "Emergency stop activated"],
    );
  }
}

export async function evaluatePriorities(): Promise<AgentPriority[]> {
  const { rows: stageCounts } = await query<{ stage: string; cnt: string }>(
    "SELECT stage, COUNT(*)::text AS cnt FROM pipeline_entries GROUP BY stage",
  );
  const counts = Object.fromEntries(stageCounts.map(r => [r.stage, Number(r.cnt)]));

  const priorities: AgentPriority[] = [];

  const discovered = counts["discovered"] ?? 0;
  const qualified = counts["qualified"] ?? 0;
  const matched = counts["matched"] ?? 0;
  const proposalPrepared = counts["proposal_prepared"] ?? 0;
  const contacted = counts["contacted"] ?? 0;
  const negotiating = counts["negotiating"] ?? 0;
  const campaignActive = counts["campaign_active"] ?? 0;
  const completed = counts["campaign_completed"] ?? 0;

  if (discovered > 20) {
    priorities.push({
      agentType: "scout_a",
      taskType: "qualify_leads",
      priority: 8,
      reason: `${discovered} unqualified prospects need review`,
      pendingCount: discovered,
    });
  }

  if (qualified > 0 && matched === 0) {
    priorities.push({
      agentType: "matching",
      taskType: "run_matching",
      priority: 9,
      reason: `${qualified} qualified prospects await matching`,
      pendingCount: qualified,
    });
  }

  if (proposalPrepared > 0) {
    priorities.push({
      agentType: "dealmaker_b",
      taskType: "send_proposals",
      priority: 9,
      reason: `${proposalPrepared} proposals ready to send`,
      pendingCount: proposalPrepared,
    });
  }

  if (contacted > 0) {
    priorities.push({
      agentType: "dealmaker_b",
      taskType: "follow_up",
      priority: 7,
      reason: `${contacted} contacts awaiting response`,
      pendingCount: contacted,
    });
  }

  if (negotiating > 0) {
    priorities.push({
      agentType: "dealmaker_b",
      taskType: "negotiate",
      priority: 10,
      reason: `${negotiating} active negotiations need attention`,
      pendingCount: negotiating,
    });
  }

  if (campaignActive > 0) {
    priorities.push({
      agentType: "assurance_c",
      taskType: "verify_deliverables",
      priority: 8,
      reason: `${campaignActive} active campaigns need monitoring`,
      pendingCount: campaignActive,
    });
  }

  if (completed > 0) {
    priorities.push({
      agentType: "dealmaker_b",
      taskType: "renewal_outreach",
      priority: 6,
      reason: `${completed} completed campaigns eligible for renewal`,
      pendingCount: completed,
    });
  }

  const { rows: sponsorCount } = await query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM organizations WHERE id IN (SELECT organization_id FROM memberships WHERE role = 'advertiser')",
  );
  const { rows: creatorCount } = await query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM organizations WHERE id IN (SELECT organization_id FROM memberships WHERE role = 'owner')",
  );
  const sponsors = Number(sponsorCount[0]?.cnt ?? 0);
  const creators = Number(creatorCount[0]?.cnt ?? 0);

  if (sponsors < creators * 0.5) {
    priorities.push({
      agentType: "scout_a",
      taskType: "discover_sponsors",
      priority: 9,
      reason: `Sponsor deficit: ${sponsors} sponsors vs ${creators} creators`,
      pendingCount: 0,
    });
  } else if (creators < sponsors * 0.5) {
    priorities.push({
      agentType: "scout_a",
      taskType: "discover_creators",
      priority: 9,
      reason: `Creator deficit: ${creators} creators vs ${sponsors} sponsors`,
      pendingCount: 0,
    });
  }

  priorities.sort((a, b) => b.priority - a.priority);
  return priorities;
}

export async function getBusinessTargets(agentType: string): Promise<BusinessTarget[]> {
  const { rows } = await query<Record<string, unknown>>(
    `SELECT * FROM business_targets
     WHERE agent_type = $1 AND period_end >= CURRENT_DATE
     ORDER BY period_start`,
    [agentType],
  );
  return rows.map(r => ({
    id: r.id as string,
    agentType: r.agent_type as string,
    targetName: r.target_name as string,
    targetValue: Number(r.target_value),
    currentValue: Number(r.current_value),
    periodStart: String(r.period_start),
    periodEnd: String(r.period_end),
  }));
}

export async function getAgentStatus(): Promise<{
  agents: Record<string, { pending: number; running: number; completed: number; failed: number }>;
  schedules: { agentType: string; enabled: boolean; lastRunAt: string | null; budgetUsed: number; budgetLimit: number }[];
}> {
  const { rows: jobCounts } = await query<{ agent_type: string; status: string; cnt: string }>(
    "SELECT agent_type, status, COUNT(*)::text AS cnt FROM agent_jobs GROUP BY agent_type, status",
  );
  const agents: Record<string, { pending: number; running: number; completed: number; failed: number }> = {};
  for (const r of jobCounts) {
    if (!agents[r.agent_type]) agents[r.agent_type] = { pending: 0, running: 0, completed: 0, failed: 0 };
    const s = r.status as keyof (typeof agents)[string];
    if (s in agents[r.agent_type]) agents[r.agent_type][s] = Number(r.cnt);
  }

  const { rows: sched } = await query<Record<string, unknown>>(
    "SELECT agent_type, enabled, last_run_at, api_calls_today, budget_limit_daily FROM agent_schedules ORDER BY agent_type",
  );
  const schedules = sched.map(r => ({
    agentType: r.agent_type as string,
    enabled: r.enabled as boolean,
    lastRunAt: r.last_run_at ? String(r.last_run_at) : null,
    budgetUsed: Number(r.api_calls_today),
    budgetLimit: Number(r.budget_limit_daily),
  }));

  return { agents, schedules };
}

export async function shouldExecute(agentType: string): Promise<OrchestratorDecision> {
  if (await isEmergencyStopped()) {
    return { allowed: false, reason: "Emergency stop is active" };
  }

  const now = new Date();
  const riyadhHour = Number(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Riyadh" }).format(now),
  );
  if (riyadhHour < 6 || riyadhHour >= 23) {
    return { allowed: false, reason: `Outside business hours (${riyadhHour}:00 Riyadh)` };
  }

  const { rows: sched } = await query<{ enabled: boolean; paused_at: unknown; api_calls_today: number; budget_limit_daily: number }>(
    "SELECT enabled, paused_at, api_calls_today, budget_limit_daily FROM agent_schedules WHERE agent_type = $1 LIMIT 1",
    [agentType],
  );
  if (sched[0]) {
    if (!sched[0].enabled) return { allowed: false, reason: "Agent schedule is disabled" };
    if (sched[0].paused_at) return { allowed: false, reason: "Agent is paused" };
    if (sched[0].api_calls_today >= sched[0].budget_limit_daily) {
      return { allowed: false, reason: "Daily budget exhausted" };
    }
  }

  return { allowed: true };
}
