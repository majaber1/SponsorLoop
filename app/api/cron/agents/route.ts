import { NextRequest, NextResponse } from "next/server";

// Vercel Cron handler for autonomous agent execution
// Schedule: configured per-agent in agent_schedules table
// All agents check emergency stop, budget limits, and business hours before execution

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { runExecutionCycle } = await import("@/lib/agent-executor");
    const result = await runExecutionCycle();
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[cron/agents] execution error:", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
