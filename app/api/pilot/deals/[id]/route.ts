import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { databaseEnabled, query } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!databaseEnabled) return NextResponse.json({ error: "Database required" }, { status: 503 });

  const result = await query<any>(`
    SELECT d.*,
      c.title AS campaign_title, c.objective AS campaign_objective,
      c.stream_date AS campaign_stream_date, c.stream_timezone AS campaign_stream_timezone,
      c.language AS campaign_language,
      buyer.name_en AS buyer_name, buyer.name_ar AS buyer_name_ar,
      seller.name_en AS seller_name, seller.name_ar AS seller_name_ar
    FROM deals d
    LEFT JOIN campaigns c ON c.id = d.campaign_id
    JOIN organizations buyer ON buyer.id = d.buyer_org_id
    JOIN organizations seller ON seller.id = d.seller_org_id
    WHERE d.id = $1 AND d.deal_type = 'pilot'
  `, [id]);

  const r = result.rows[0];
  if (!r) return NextResponse.json({ error: "Deal not found" }, { status: 404 });

  const isBuyer = user.organizationId === r.buyer_org_id;
  const isSeller = user.organizationId === r.seller_org_id;
  if (!isBuyer && !isSeller && user.role !== "admin") {
    return NextResponse.json({ error: "Not authorized" }, { status: 403 });
  }

  return NextResponse.json({
    data: {
      id: r.id,
      campaignId: r.campaign_id,
      campaignTitle: r.campaign_title,
      campaignObjective: r.campaign_objective,
      buyerOrgId: r.buyer_org_id,
      buyerName: r.buyer_name,
      buyerNameAr: r.buyer_name_ar,
      sellerOrgId: r.seller_org_id,
      sellerName: r.seller_name,
      sellerNameAr: r.seller_name_ar,
      stage: r.stage,
      payoutAmount: Number(r.payout_amount ?? r.agreed_amount ?? 0),
      currency: r.currency,
      streamScheduledAt: r.stream_scheduled_at ?? r.campaign_stream_date,
      streamTimezone: r.stream_timezone ?? r.campaign_stream_timezone ?? "Asia/Riyadh",
      deliverables: r.deliverables ?? [],
      logoUrl: r.logo_url,
      mentionScript: r.mention_script,
      disclosureInstructions: r.disclosure_instructions,
      recordingUrl: r.recording_url,
      recordingTimestamps: r.recording_timestamps,
      correctionReason: r.correction_reason,
      completedAt: r.completed_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      isBuyer,
      isSeller,
      role: isBuyer ? "sponsor" : "creator",
    },
  });
}
