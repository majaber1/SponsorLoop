import { NextRequest, NextResponse } from "next/server";
import { databaseEnabled } from "@/lib/db";
import { listPipeline, getPipelineSummary, createPipelineEntry, advancePipeline } from "@/lib/pipeline";
import type { PipelineStage } from "@/lib/pipeline";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const view = req.nextUrl.searchParams.get("view");
  if (view === "summary") {
    const summary = await getPipelineSummary();
    return NextResponse.json({ summary });
  }

  const stage = req.nextUrl.searchParams.get("stage") as PipelineStage | null;
  const entries = await listPipeline({ stage: stage ?? undefined });
  return NextResponse.json({ entries });
}

export async function POST(req: NextRequest) {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.action === "advance" && body.entryId && body.newStage) {
    const entry = await advancePipeline(body.entryId, body.newStage, body.agentAction);
    return NextResponse.json(entry);
  }

  const entry = await createPipelineEntry({
    leadId: body.leadId,
    showcaseEntityId: body.showcaseEntityId,
    organizationId: body.organizationId,
    stage: body.stage,
    counterpartyId: body.counterpartyId,
    counterpartyType: body.counterpartyType,
    matchResultId: body.matchResultId,
    assignedAgent: body.assignedAgent,
    nextAction: body.nextAction,
  });

  return NextResponse.json(entry, { status: 201 });
}
