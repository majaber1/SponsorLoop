import { NextRequest, NextResponse } from "next/server";
import { databaseEnabled } from "@/lib/db";
import { listJobs, getSchedules, enqueueJob } from "@/lib/agent-runtime";
import type { AgentType } from "@/lib/agent-runtime";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const agentType = req.nextUrl.searchParams.get("type") as AgentType | null;
  const status = req.nextUrl.searchParams.get("status") as "pending" | "running" | "completed" | "failed" | null;

  const [jobs, schedules] = await Promise.all([
    listJobs({ agentType: agentType ?? undefined, status: status ?? undefined, limit: 25 }),
    getSchedules(agentType ?? undefined),
  ]);

  return NextResponse.json({ jobs, schedules });
}

export async function POST(req: NextRequest) {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 });

  const body = await req.json();
  const validTypes: AgentType[] = ["scout_a", "dealmaker_b", "matching", "maintenance"];
  if (!validTypes.includes(body.agentType)) {
    return NextResponse.json({ error: "Invalid agent type" }, { status: 400 });
  }

  const job = await enqueueJob({
    agentType: body.agentType,
    jobType: body.jobType ?? "manual",
    priority: body.priority ?? 5,
    inputData: body.inputData ?? {},
    idempotencyKey: body.idempotencyKey,
    createdBy: session.id,
  });

  return NextResponse.json(job, { status: 201 });
}
