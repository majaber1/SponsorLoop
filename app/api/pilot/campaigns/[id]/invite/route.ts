import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { databaseEnabled, query, pool } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { checkCampaignReleasable } from "@/lib/scouting";
import { randomBytes } from "node:crypto";

const sendOfferSchema = z.object({
  applicationId: z.string().uuid(),
});

const inviteSchema = z.object({
  creatorEmail: z.string().email().max(320),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: campaignId } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!databaseEnabled || !pool) return NextResponse.json({ error: "Database required" }, { status: 503 });

  const body = await request.json();

  if (body.applicationId) {
    return handleSendOffer(campaignId, user, body);
  }
  if (body.creatorEmail) {
    return handleInvite(campaignId, user, body);
  }

  return NextResponse.json({ error: "Must provide applicationId or creatorEmail" }, { status: 400 });
}

async function handleSendOffer(campaignId: string, user: any, body: any) {
  const parsed = sendOfferSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });

  const limited = await limitRequest("pilot_offer:user", user.id, 20, 300);
  if (limited) return limited;

  const client = await pool!.connect();
  try {
    await client.query("BEGIN");

    const { rows: [campaign] } = await client.query<any>(
      "SELECT * FROM campaigns WHERE id = $1 AND campaign_type = 'pilot' AND organization_id = $2 FOR UPDATE",
      [campaignId, user.organizationId],
    );
    if (!campaign) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Campaign not found or not yours" }, { status: 404 });
    }

    const { rows: [app] } = await client.query<any>(
      "SELECT * FROM campaign_applications WHERE id = $1 AND campaign_id = $2 AND status = 'pending' FOR UPDATE",
      [parsed.data.applicationId, campaignId],
    );
    if (!app) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Application not found or already processed" }, { status: 404 });
    }

    const activeDeals = await client.query<{ count: string }>(
      "SELECT count(*) FROM deals WHERE campaign_id = $1 AND deal_type = 'pilot' AND stage NOT IN ('cancelled')",
      [campaignId],
    );
    if (Number(activeDeals.rows[0].count) >= campaign.max_slots) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "All campaign slots are filled" }, { status: 409 });
    }

    const eligibility = await checkCampaignReleasable(campaignId);
    if (!eligibility.releasable) {
      await client.query("ROLLBACK");
      const reasons = eligibility.blocking.map(c => `${c.checkType}: ${c.status}`);
      return NextResponse.json({
        error: "Campaign has unresolved eligibility checks",
        blocking: reasons,
      }, { status: 403 });
    }

    const existingDeal = await client.query(
      "SELECT id FROM deals WHERE campaign_id = $1 AND seller_org_id = $2 AND deal_type = 'pilot' AND stage NOT IN ('cancelled')",
      [campaignId, app.creator_org_id],
    );
    if (existingDeal.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Creator already has an active deal for this campaign" }, { status: 409 });
    }

    const { rows: [opp] } = await client.query<any>(
      "SELECT id FROM opportunities WHERE organization_id = $1 LIMIT 1",
      [app.creator_org_id],
    );
    const opportunityId = opp?.id;
    if (!opportunityId) {
      const { rows: [newOpp] } = await client.query<any>(
        `INSERT INTO opportunities (organization_id, category, title_ar, title_en, starting_price, status)
         VALUES ($1, 'creators', 'بث مباشر', 'Live stream', $2, 'published') RETURNING id`,
        [app.creator_org_id, campaign.payout_amount],
      );
      var finalOppId = newOpp.id;
    } else {
      var finalOppId = opportunityId;
    }

    const { rows: [deal] } = await client.query<{ id: string }>(
      `INSERT INTO deals (
        campaign_id, opportunity_id, buyer_org_id, seller_org_id, stage, deal_type,
        agreed_amount, payout_amount, stream_scheduled_at, stream_timezone,
        deliverables, logo_url, mention_script, disclosure_instructions
      ) VALUES ($1,$2,$3,$4,'offer','pilot',$5,$6,$7,$8,$9::jsonb,$10,$11,$12) RETURNING id`,
      [
        campaignId, finalOppId, user.organizationId, app.creator_org_id,
        campaign.payout_amount, campaign.payout_amount, campaign.stream_date,
        campaign.stream_timezone, JSON.stringify(campaign.deliverables ?? []),
        campaign.logo_url, campaign.mention_script, campaign.disclosure_instructions,
      ],
    );

    await client.query(
      "UPDATE campaign_applications SET status = 'accepted', updated_at = now() WHERE id = $1",
      [app.id],
    );

    await client.query(
      `INSERT INTO notifications (user_id, type, title_ar, title_en, body_ar, body_en, link)
       VALUES ($1, 'deal_update', 'وصلك عرض رعاية جديد', 'New sponsorship offer received',
               'تم اختيارك لحملة رعاية — راجع العرض واقبل أو ارفض', 'You''ve been selected for a campaign — review and accept or decline', $2)`,
      [app.creator_user_id, `/deals/${deal.id}`],
    );

    await client.query("COMMIT");

    await writeAuditLog(user, "pilot_offer_sent", "deal", deal.id, null, {
      campaignId, applicationId: app.id, creatorOrgId: app.creator_org_id,
    });

    return NextResponse.json({ data: { dealId: deal.id } }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function handleInvite(campaignId: string, user: any, body: any) {
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const limited = await limitRequest("pilot_invite:user", user.id, 50, 300);
  if (limited) return limited;

  const campaign = await query<any>(
    "SELECT id, organization_id, visibility FROM campaigns WHERE id = $1 AND campaign_type = 'pilot' AND organization_id = $2",
    [campaignId, user.organizationId],
  );
  if (!campaign.rows[0]) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });

  const token = randomBytes(32).toString("hex");
  await query(
    `INSERT INTO campaign_invitations (campaign_id, creator_email, invite_token)
     VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [campaignId, parsed.data.creatorEmail, token],
  );

  await writeAuditLog(user, "pilot_invite_sent", "campaign_invitation", token, null, {
    campaignId, creatorEmail: parsed.data.creatorEmail,
  });

  return NextResponse.json({ data: { inviteToken: token } }, { status: 201 });
}
