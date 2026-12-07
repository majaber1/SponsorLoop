import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { databaseEnabled, query } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";
import { randomUUID } from "node:crypto";

const createSchema = z.object({
  title: z.string().min(3).max(200),
  objective: z.string().min(2).max(1000),
  budget: z.number().positive(),
  payoutAmount: z.number().positive(),
  visibility: z.enum(["public", "invite_only"]).default("invite_only"),
  maxSlots: z.number().int().min(1).max(10).default(1),
  streamDate: z.string().min(1),
  streamTimezone: z.string().default("Asia/Riyadh"),
  language: z.enum(["ar", "en"]).default("ar"),
  deliverables: z.array(z.string().max(500)).min(1).max(10),
  eligibleCategories: z.array(z.string()).optional(),
  logoUrl: z.string().url().max(2000).optional(),
  mentionScript: z.string().max(2000).optional(),
  disclosureInstructions: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!["advertiser", "agency", "admin"].includes(user.role)) {
    return NextResponse.json({ error: "Advertiser or agency role required" }, { status: 403 });
  }
  const limited = await limitRequest("pilot_campaign:user", user.id, 10, 300);
  if (limited) return limited;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid campaign", details: parsed.error.flatten() }, { status: 400 });

  const d = parsed.data;
  if (!databaseEnabled) {
    const id = `camp-${randomUUID()}`;
    return NextResponse.json({
      data: { id, ...d, organizationId: user.organizationId, status: "active", createdAt: new Date().toISOString() }
    }, { status: 201 });
  }

  const result = await query<{ id: string }>(`
    INSERT INTO campaigns (
      organization_id, owner_user_id, title, objective, budget, campaign_type, visibility,
      max_slots, payout_amount, stream_date, stream_timezone, language,
      deliverables, eligible_categories, logo_url, mention_script, disclosure_instructions, status
    ) VALUES ($1,$2,$3,$4,$5,'pilot',$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,'active')
    RETURNING id
  `, [
    user.organizationId, user.id, d.title, d.objective, d.budget, d.visibility,
    d.maxSlots, d.payoutAmount, d.streamDate, d.streamTimezone, d.language,
    JSON.stringify(d.deliverables), JSON.stringify(d.eligibleCategories ?? []),
    d.logoUrl ?? null, d.mentionScript ?? null, d.disclosureInstructions ?? null,
  ]);

  await writeAuditLog(user, "pilot_campaign_created", "campaign", result.rows[0].id, null, {
    title: d.title, budget: d.budget, payoutAmount: d.payoutAmount,
  });

  return NextResponse.json({ data: { id: result.rows[0].id } }, { status: 201 });
}

export async function GET(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (!databaseEnabled) return NextResponse.json({ data: [] });

  const result = await query<any>(`
    SELECT c.*, org.name_ar, org.name_en,
      (SELECT count(*) FROM campaign_applications a WHERE a.campaign_id = c.id) AS application_count,
      (SELECT count(*) FROM deals d WHERE d.campaign_id = c.id AND d.deal_type = 'pilot' AND d.stage NOT IN ('cancelled')) AS active_deals
    FROM campaigns c
    JOIN organizations org ON org.id = c.organization_id
    WHERE c.campaign_type = 'pilot' AND c.organization_id = $1
    ORDER BY c.created_at DESC
  `, [user.organizationId]);

  return NextResponse.json({
    data: result.rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      objective: r.objective,
      budget: Number(r.budget),
      payoutAmount: Number(r.payout_amount),
      visibility: r.visibility,
      maxSlots: r.max_slots,
      streamDate: r.stream_date,
      language: r.language,
      deliverables: r.deliverables ?? [],
      status: r.status,
      applicationCount: Number(r.application_count),
      activeDeals: Number(r.active_deals),
      createdAt: r.created_at,
    })),
  });
}
