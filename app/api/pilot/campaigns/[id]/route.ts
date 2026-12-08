import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { databaseEnabled, query } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database required" }, { status: 503 });
  }

  const result = await query<any>(`
    SELECT c.*, org.name_ar, org.name_en, org.verification_status AS org_verified
    FROM campaigns c
    JOIN organizations org ON org.id = c.organization_id
    WHERE c.id = $1 AND c.campaign_type = 'pilot'
  `, [id]);

  const r = result.rows[0];
  if (!r) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });

  const user = await getSession();
  const isOwner = user?.organizationId === r.organization_id;

  const acceptedCount = await query<{ count: string }>(
    "SELECT count(*) FROM deals WHERE campaign_id = $1 AND deal_type = 'pilot' AND stage NOT IN ('cancelled')",
    [id],
  );
  const slotsUsed = Number(acceptedCount.rows[0]?.count ?? 0);

  const campaign = {
    id: r.id,
    organizationId: r.organization_id,
    organizationNameAr: r.name_ar,
    organizationNameEn: r.name_en,
    organizationVerified: r.org_verified === "verified",
    title: r.title,
    objective: r.objective,
    budget: Number(r.budget),
    payoutAmount: Number(r.payout_amount),
    currency: r.currency,
    visibility: r.visibility,
    maxSlots: r.max_slots,
    slotsUsed,
    slotsRemaining: r.max_slots - slotsUsed,
    streamDate: r.stream_date,
    streamTimezone: r.stream_timezone,
    language: r.language,
    deliverables: r.deliverables ?? [],
    eligibleCategories: r.eligible_categories ?? [],
    logoUrl: r.logo_url,
    mentionScript: r.mention_script,
    disclosureInstructions: r.disclosure_instructions,
    status: r.status,
    createdAt: r.created_at,
    isOwner,
  };

  return NextResponse.json({ data: campaign });
}
