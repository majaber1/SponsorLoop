import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const agreementId = searchParams.get("agreementId");
  const disputeId = searchParams.get("id");

  try {
    const disputes = await import("@/lib/disputes");
    if (disputeId) {
      const dispute = await disputes.getDispute(disputeId);
      return NextResponse.json({ dispute });
    }
    const items = await disputes.listDisputes(agreementId ?? undefined);
    return NextResponse.json({ disputes: items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { action } = body;

  try {
    const disputes = await import("@/lib/disputes");

    switch (action) {
      case "raise": {
        if (!body.agreementId || !body.description || !body.disputeType) {
          return NextResponse.json({ error: "agreementId, disputeType, and description required" }, { status: 400 });
        }
        const dispute = await disputes.raiseDispute({
          agreementId: body.agreementId,
          deliverableId: body.deliverableId,
          raisedBy: session.id,
          disputeType: body.disputeType,
          description: body.description,
          remediationDeadline: body.remediationDeadline,
        });
        return NextResponse.json({ ok: true, dispute });
      }
      case "update": {
        if (!body.disputeId) return NextResponse.json({ error: "disputeId required" }, { status: 400 });
        await disputes.updateDispute(body.disputeId, {
          status: body.status,
          assignedTo: body.assignedTo,
          resolution: body.resolutionSummary ?? body.resolution,
          resolvedBy: body.resolvedBy,
        });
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
