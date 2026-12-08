import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const agreementId = searchParams.get("agreementId");
  if (!agreementId) return NextResponse.json({ error: "agreementId required" }, { status: 400 });

  try {
    const milestones = await import("@/lib/payment-milestones");
    const [items, summary] = await Promise.all([
      milestones.getMilestones(agreementId),
      milestones.getMilestoneSummary(agreementId),
    ]);
    return NextResponse.json({ milestones: items, summary });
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
    const milestones = await import("@/lib/payment-milestones");

    switch (action) {
      case "create": {
        if (!body.agreementId || !body.milestones?.length) {
          return NextResponse.json({ error: "agreementId and milestones array required" }, { status: 400 });
        }
        const created = await milestones.createMilestones(body.agreementId, body.milestones);
        return NextResponse.json({ ok: true, milestones: created });
      }
      case "approve": {
        if (!body.milestoneId) return NextResponse.json({ error: "milestoneId required" }, { status: 400 });
        await milestones.approveMilestone(body.milestoneId, session.id);
        return NextResponse.json({ ok: true });
      }
      case "mark_paid": {
        if (!body.milestoneId) return NextResponse.json({ error: "milestoneId required" }, { status: 400 });
        if (session.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
        await milestones.markPaid(body.milestoneId, body.paymentReference ?? "manual");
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
