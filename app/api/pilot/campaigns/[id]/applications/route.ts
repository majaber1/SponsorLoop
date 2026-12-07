import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { databaseEnabled, query, pool } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";

const applySchema = z.object({
  channelLink: z.string().url().max(2000),
  proposedStreamTime: z.string().optional(),
  note: z.string().max(1000).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: campaignId } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("pilot_apply:user", user.id, 10, 300);
  if (limited) return limited;

  const parsed = applySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid application", details: parsed.error.flatten() }, { status: 400 });

  if (!databaseEnabled || !pool) return NextResponse.json({ error: "Database required" }, { status: 503 });

  const campaign = await query<any>(
    "SELECT id, organization_id, status, visibility, max_slots FROM campaigns WHERE id = $1 AND campaign_type = 'pilot'",
    [campaignId],
  );
  if (!campaign.rows[0]) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  const c = campaign.rows[0];
  if (c.status !== "active") return NextResponse.json({ error: "Campaign is not accepting applications" }, { status: 409 });
  if (c.organization_id === user.organizationId) return NextResponse.json({ error: "Cannot apply to your own campaign" }, { status: 403 });

  if (c.visibility === "invite_only") {
    const invite = await query<any>(
      "SELECT id FROM campaign_invitations WHERE campaign_id = $1 AND (creator_org_id = $2 OR creator_email = $3) AND status IN ('pending','viewed')",
      [campaignId, user.organizationId, user.email],
    );
    if (!invite.rows[0]) return NextResponse.json({ error: "Invitation required for this campaign" }, { status: 403 });
  }

  const d = parsed.data;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT id, status FROM campaign_applications WHERE campaign_id = $1 AND creator_org_id = $2",
      [campaignId, user.organizationId],
    );
    if (existing.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Already applied", applicationId: existing.rows[0].id }, { status: 409 });
    }

    const result = await client.query<{ id: string }>(
      `INSERT INTO campaign_applications (campaign_id, creator_org_id, creator_user_id, channel_link, proposed_stream_time, note)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [campaignId, user.organizationId, user.id, d.channelLink, d.proposedStreamTime ?? null, d.note ?? null],
    );

    if (c.visibility === "invite_only") {
      await client.query(
        "UPDATE campaign_invitations SET status = 'applied' WHERE campaign_id = $1 AND (creator_org_id = $2 OR creator_email = $3)",
        [campaignId, user.organizationId, user.email],
      );
    }

    await client.query("COMMIT");

    await writeAuditLog(user, "pilot_application_submitted", "campaign_application", result.rows[0].id, null, {
      campaignId, channelLink: d.channelLink,
    });

    return NextResponse.json({ data: { id: result.rows[0].id } }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: campaignId } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!databaseEnabled) return NextResponse.json({ data: [] });

  const campaign = await query<any>(
    "SELECT organization_id FROM campaigns WHERE id = $1 AND campaign_type = 'pilot'",
    [campaignId],
  );
  if (!campaign.rows[0]) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  if (campaign.rows[0].organization_id !== user.organizationId && user.role !== "admin") {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  const result = await query<any>(`
    SELECT a.*, u.display_name, u.email, org.name_en AS org_name, org.name_ar AS org_name_ar
    FROM campaign_applications a
    JOIN users u ON u.id = a.creator_user_id
    JOIN organizations org ON org.id = a.creator_org_id
    WHERE a.campaign_id = $1
    ORDER BY a.created_at DESC
  `, [campaignId]);

  return NextResponse.json({
    data: result.rows.map((r: any) => ({
      id: r.id,
      creatorName: r.display_name,
      creatorEmail: r.email,
      creatorOrgName: r.org_name,
      creatorOrgNameAr: r.org_name_ar,
      creatorOrgId: r.creator_org_id,
      channelLink: r.channel_link,
      proposedStreamTime: r.proposed_stream_time,
      note: r.note,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
}
