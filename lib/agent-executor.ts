import { AgentType, claimNextJob, enqueueJob } from "./agent-runtime";
import { isEmergencyStopped, evaluatePriorities, shouldExecute } from "./orchestrator";
import { executeBotA } from "./bot-a-scout";
import { executeBotB } from "./bot-b-dealmaker";
import { executeBotC } from "./bot-c-assurance";

export type ExecutionResult = {
  agentType: AgentType;
  jobId: string | null;
  executed: boolean;
  skipped: boolean;
  reason?: string;
  durationMs: number;
};

export type CycleReport = {
  cycleId: string;
  startedAt: string;
  completedAt: string;
  results: ExecutionResult[];
  emergencyStopped: boolean;
};

async function executeAgent(agentType: AgentType): Promise<ExecutionResult> {
  const start = Date.now();

  const decision = await shouldExecute(agentType);
  if (!decision.allowed) {
    return { agentType, jobId: null, executed: false, skipped: true,
      reason: decision.reason, durationMs: Date.now() - start };
  }

  const job = await claimNextJob(agentType);
  if (!job) {
    return { agentType, jobId: null, executed: false, skipped: true,
      reason: "No pending jobs", durationMs: Date.now() - start };
  }

  switch (agentType) {
    case "scout_a":
      await executeBotA(job);
      break;
    case "dealmaker_b":
      await executeBotB(job);
      break;
    case "assurance_c":
      await executeBotC(job);
      break;
    case "matching":
    case "maintenance":
    case "orchestrator":
      break;
  }

  return { agentType, jobId: job.id, executed: true, skipped: false,
    durationMs: Date.now() - start };
}

export async function runExecutionCycle(): Promise<CycleReport> {
  const cycleId = `cycle_${Date.now()}`;
  const startedAt = new Date().toISOString();
  const results: ExecutionResult[] = [];

  if (await isEmergencyStopped()) {
    return { cycleId, startedAt, completedAt: new Date().toISOString(),
      results: [], emergencyStopped: true };
  }

  const priorities = await evaluatePriorities();

  const agentOrder: AgentType[] = [];
  for (const p of priorities) {
    const at = p.agentType as AgentType;
    if (!agentOrder.includes(at)) agentOrder.push(at);
  }
  for (const at of ["scout_a", "dealmaker_b", "assurance_c", "matching"] as AgentType[]) {
    if (!agentOrder.includes(at)) agentOrder.push(at);
  }

  for (const agentType of agentOrder) {
    const result = await executeAgent(agentType);
    results.push(result);
  }

  return { cycleId, startedAt, completedAt: new Date().toISOString(),
    results, emergencyStopped: false };
}

export async function enqueueScheduledWork(): Promise<{ enqueued: number; types: string[] }> {
  const priorities = await evaluatePriorities();
  let enqueued = 0;
  const types: string[] = [];

  for (const p of priorities) {
    if (p.priority >= 7 && p.pendingCount > 0) {
      await enqueueJob({
        agentType: p.agentType as AgentType,
        jobType: p.taskType,
        priority: p.priority,
        inputData: { scheduledAt: new Date().toISOString(), pendingCount: p.pendingCount },
        idempotencyKey: `sched_${p.agentType}_${p.taskType}_${new Date().toISOString().split("T")[0]}`,
      });
      enqueued++;
      types.push(`${p.agentType}:${p.taskType}`);
    }
  }

  return { enqueued, types };
}
