import { notifyOrganization } from "./operations";
import { databaseEnabled, pool, query } from "./db";
import { demoState } from "./demo-store";
import { writeAuditLog } from "./audit";
import type { SessionUser, SponsorshipOfferReply } from "./types";

export async function getOfferReply(dealId: string): Promise<SponsorshipOfferReply | null> {
  if (!databaseEnabled) return demoState.offerReplies.get(dealId) ?? null;
  const result = await query<{ decision: SponsorshipOfferReply }>(
    "SELECT decision FROM deal_approvals WHERE deal_id=$1 AND approval_type='sponsorship_offer' ORDER BY created_at DESC LIMIT 1",
    [dealId]
  );
  return result.rows[0]?.decision ?? null;
}

export async function replyToOffer(dealId: string, actor: SessionUser, decision: SponsorshipOfferReply) {
  if (!databaseEnabled) {
    const deal = demoState.deals.find(item => item.id === dealId && item.sellerOrgId === actor.organizationId);
    if (!deal?.campaignId) return null;
    const existing = demoState.offerReplies.get(dealId);
    if (existing) return existing;
    if (deal.stage !== "offer_submitted" && deal.stage !== "rights_holder_review") return null;
    demoState.offerReplies.set(dealId, decision);
    deal.updatedAt = new Date().toISOString();
    return decision;
  }

  if (!pool) throw new Error("Database unavailable");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: [deal] } = await client.query(
      "SELECT stage, buyer_org_id FROM deals WHERE id::text=$1 AND seller_org_id=$2 AND campaign_id IS NOT NULL FOR UPDATE",
      [dealId, actor.organizationId]
    );
    if (!deal) {
      await client.query("ROLLBACK");
      return null;
    }
    const { rows: [existing] } = await client.query<{ decision: SponsorshipOfferReply }>(
      "SELECT decision FROM deal_approvals WHERE deal_id=$1 AND approval_type='sponsorship_offer' ORDER BY created_at DESC LIMIT 1",
      [dealId]
    );
    if (existing) {
      await client.query("COMMIT");
      return existing.decision;
    }
    if (deal.stage !== "offer_submitted" && deal.stage !== "rights_holder_review") {
      await client.query("ROLLBACK");
      return null;
    }
    await client.query(
      "INSERT INTO deal_approvals (deal_id, organization_id, approval_type, decision, actor_user_id) VALUES ($1,$2,'sponsorship_offer',$3,$4)",
      [dealId, actor.organizationId, decision, actor.id]
    );
    await client.query("UPDATE deals SET updated_at=now() WHERE id=$1", [dealId]);
    await notifyOrganization(client, deal.buyer_org_id, dealId, "وصل رد على عرض الرعاية", "Reply to your sponsorship offer");
    await client.query("COMMIT");
    await writeAuditLog(actor, "offer_reply", "deal", dealId, null, { decision });
    return decision;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
