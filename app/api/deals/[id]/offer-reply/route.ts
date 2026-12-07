import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { sponsorshipOfferReplies } from "@/lib/types";
import { replyToOffer } from "@/lib/offer-replies";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ decision: z.enum(sponsorshipOfferReplies) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("offer-reply:user", user.id, 20, 60);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  const { id } = await params;
  const decision = await replyToOffer(id, user, parsed.data.decision);
  if (!decision) return NextResponse.json({ error: "Offer is unavailable to this account" }, { status: 404 });
  await writeAuditLog(user, "offer_reply", "deal", id, null, { decision });
  return NextResponse.json({ data: decision });
}
