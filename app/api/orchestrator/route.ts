import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { evaluatePriorities, getAgentStatus, isEmergencyStopped, getConfig } = await import("@/lib/orchestrator");
    const [priorities, agentStatus, emergencyStopped, botATargets, botBTargets, botCTargets] = await Promise.all([
      evaluatePriorities(),
      getAgentStatus(),
      isEmergencyStopped(),
      getConfig("bot_a_targets"),
      getConfig("bot_b_targets"),
      getConfig("bot_c_targets"),
    ]);
    return NextResponse.json({
      emergencyStopped,
      priorities,
      agentStatus,
      targets: { botA: botATargets, botB: botBTargets, botC: botCTargets },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { action } = body;

  try {
    const orch = await import("@/lib/orchestrator");

    switch (action) {
      case "emergency_stop": {
        await orch.setEmergencyStop(true, body.reason ?? "Manual emergency stop");
        return NextResponse.json({ ok: true, stopped: true });
      }
      case "resume": {
        await orch.setEmergencyStop(false);
        return NextResponse.json({ ok: true, stopped: false });
      }
      case "set_config": {
        if (!body.key || body.value === undefined) {
          return NextResponse.json({ error: "key and value required" }, { status: 400 });
        }
        await orch.setConfig(body.key, body.value, session.id);
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
