import { limitRequest } from "@/lib/request-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createDeal, listDeals, getCampaignBudget, getOpportunity } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { databaseEnabled } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";

const isProduction = process.env.NODE_ENV === "production";

const schema = z.object({
  opportunityId: z.string().min(1),
  campaignId: z.string().optional(),
  amount: z.number().positive().optional(),
});

export async function GET() {
  const user = await getSession();
  if ((isProduction || databaseEnabled) && !user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  return NextResponse.json({ data: await listDeals(user?.organizationId, user?.role === "admin") });
}

export async function POST(request: Request) {
  const user = await getSession();
  if ((isProduction || databaseEnabled) && !user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (databaseEnabled && user && !["advertiser", "agency", "admin"].includes(user.role)) {
    return NextResponse.json({ error: "Buyer role required" }, { status: 403 });
  }
  if (user) {
    const limited = await limitRequest("offer:user", user.id, 24);
    if (limited) return limited;
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid deal" }, { status: 400 });

  const opportunity = await getOpportunity(parsed.data.opportunityId);
  if (!opportunity) return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });

  if (user?.organizationId === opportunity.organizationId) {
    return NextResponse.json({ error: "You cannot make an offer on your own opportunity" }, { status: 403 });
  }

  if (parsed.data.campaignId) {
    const budget = await getCampaignBudget(parsed.data.campaignId, user?.organizationId);
    if (budget === null) return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    if ((parsed.data.amount ?? opportunity.startingPrice) > budget) {
      return NextResponse.json({ error: "Offer exceeds the campaign budget" }, { status: 422 });
    }
  }

  try {
    const data = await createDeal({ ...parsed.data, buyerOrgId: user?.organizationId });
    if (user && databaseEnabled) {
      await writeAuditLog(user, "deal_created", "deal", data.id, null, {
        opportunityId: parsed.data.opportunityId,
        amount: parsed.data.amount,
      });
    }
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Create failed" }, { status: 500 });
  }
}
