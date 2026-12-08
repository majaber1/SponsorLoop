import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { databaseEnabled, query, pool } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { canAdvancePilotDeal } from "@/lib/deal-transitions";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
  }),
  z.object({
    action: z.literal("decline"),
  }),
  z.object({
    action: z.literal("submit_evidence"),
    recordingUrl: z.string().url().max(2000),
    timestamps: z.string().max(1000).optional(),
  }),
  z.object({
    action: z.literal("approve_evidence"),
  }),
  z.object({
    action: z.literal("request_correction"),
    reason: z.string().min(1).max(2000),
  }),
  z.object({
    action: z.literal("cancel"),
  }),
]);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: dealId } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("pilot_action:user", user.id, 30, 60);
  if (limited) return limited;

  const parsed = actionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid action", details: parsed.error.flatten() }, { status: 400 });

  if (!databaseEnabled || !pool) return NextResponse.json({ error: "Database required" }, { status: 503 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { rows: [deal] } = await client.query<any>(
      `SELECT d.*, c.organization_id AS campaign_org_id
       FROM deals d
       LEFT JOIN campaigns c ON c.id = d.campaign_id
       WHERE d.id = $1 AND d.deal_type = 'pilot' FOR UPDATE OF d`,
      [dealId],
    );
    if (!deal) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Deal not found" }, { status: 404 });
    }

    const isBuyer = user.organizationId === deal.buyer_org_id;
    const isSeller = user.organizationId === deal.seller_org_id;
    if (!isBuyer && !isSeller && user.role !== "admin") {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }

    const side = isBuyer ? "buyer" : isSeller ? "seller" : "admin";
    const action = parsed.data.action;
    let newStage: string | null = null;
    const updates: string[] = [];
    const updateValues: unknown[] = [];

    switch (action) {
      case "accept": {
        if (!canAdvancePilotDeal(deal.stage, "accepted", side === "admin" ? "seller" : side)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot accept from current state" }, { status: 409 });
        }
        newStage = "accepted";
        break;
      }
      case "decline": {
        if (deal.stage !== "offer" || !isSeller) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot decline from current state" }, { status: 409 });
        }
        newStage = "cancelled";
        break;
      }
      case "submit_evidence": {
        const d = parsed.data;
        const effectiveSide = side === "admin" ? "seller" : side;
        const directOk = canAdvancePilotDeal(deal.stage, "awaiting_evidence_approval", effectiveSide);
        const viaStream = deal.stage === "accepted"
          && canAdvancePilotDeal("accepted", "awaiting_stream", effectiveSide)
          && canAdvancePilotDeal("awaiting_stream", "awaiting_evidence_approval", effectiveSide);
        if (!directOk && !viaStream) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot submit evidence from current state" }, { status: 409 });
        }
        newStage = "awaiting_evidence_approval";
        updates.push("recording_url = $" + (updateValues.length + 2));
        updateValues.push(d.recordingUrl);
        updates.push("recording_timestamps = $" + (updateValues.length + 2));
        updateValues.push(d.timestamps ?? null);
        updates.push("correction_reason = NULL");
        break;
      }
      case "approve_evidence": {
        if (!canAdvancePilotDeal(deal.stage, "completed", side === "admin" ? "buyer" : side)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot approve from current state" }, { status: 409 });
        }
        newStage = "completed";
        updates.push("completed_at = now()");
        break;
      }
      case "request_correction": {
        const d = parsed.data;
        if (!canAdvancePilotDeal(deal.stage, "awaiting_stream", side === "admin" ? "buyer" : side)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot request correction from current state" }, { status: 409 });
        }
        newStage = "awaiting_stream";
        updates.push("correction_reason = $" + (updateValues.length + 2));
        updateValues.push(d.reason);
        break;
      }
      case "cancel": {
        if (!canAdvancePilotDeal(deal.stage, "cancelled", side === "admin" ? "buyer" : side)) {
          await client.query("ROLLBACK");
          return NextResponse.json({ error: "Cannot cancel from current state" }, { status: 409 });
        }
        newStage = "cancelled";
        break;
      }
    }

    if (!newStage) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "No valid transition" }, { status: 409 });
    }

    const setClause = ["stage = $1", "updated_at = now()", ...updates].join(", ");
    const allValues = [newStage, ...updateValues, dealId];
    await client.query(
      `UPDATE deals SET ${setClause} WHERE id = $${allValues.length}`,
      allValues,
    );

    await client.query(
      `INSERT INTO deal_events (deal_id, actor_user_id, event_type, payload)
       VALUES ($1, $2, $3, $4::jsonb)`,
      [dealId, user.id, `pilot_${action}`, JSON.stringify({ from: deal.stage, to: newStage })],
    );

    await client.query(
      `INSERT INTO audit_log (user_id, organization_id, action, entity_type, entity_id, before_state, after_state)
       VALUES ($1, $2, $3, 'deal', $4, $5::jsonb, $6::jsonb)`,
      [user.id, user.organizationId, `pilot_${action}`, dealId,
       JSON.stringify({ stage: deal.stage }),
       JSON.stringify({ stage: newStage })],
    );

    await client.query("COMMIT");

    await writeAuditLog(user, `pilot_deal_${action}`, "deal", dealId,
      { stage: deal.stage }, { stage: newStage });

    return NextResponse.json({ data: { dealId, stage: newStage, action } });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
