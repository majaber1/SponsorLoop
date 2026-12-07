import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { databaseEnabled, query } from "@/lib/db";

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!databaseEnabled) return NextResponse.json({ data: [] });

  const result = await query<any>(`
    SELECT d.id, d.stage, d.payout_amount, d.stream_scheduled_at, d.stream_timezone,
      d.created_at, d.updated_at, d.completed_at,
      c.title AS campaign_title,
      buyer.name_en AS buyer_name, buyer.name_ar AS buyer_name_ar,
      seller.name_en AS seller_name, seller.name_ar AS seller_name_ar
    FROM deals d
    LEFT JOIN campaigns c ON c.id = d.campaign_id
    JOIN organizations buyer ON buyer.id = d.buyer_org_id
    JOIN organizations seller ON seller.id = d.seller_org_id
    WHERE d.deal_type = 'pilot' AND (d.buyer_org_id = $1 OR d.seller_org_id = $1)
    ORDER BY d.updated_at DESC
  `, [user.organizationId]);

  return NextResponse.json({
    data: result.rows.map((r: any) => ({
      id: r.id,
      campaignTitle: r.campaign_title,
      stage: r.stage,
      payoutAmount: Number(r.payout_amount ?? 0),
      streamScheduledAt: r.stream_scheduled_at,
      streamTimezone: r.stream_timezone ?? "Asia/Riyadh",
      buyerName: r.buyer_name,
      buyerNameAr: r.buyer_name_ar,
      sellerName: r.seller_name,
      sellerNameAr: r.seller_name_ar,
      role: user.organizationId === r.buyer_org_id ? "sponsor" : "creator",
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
}
