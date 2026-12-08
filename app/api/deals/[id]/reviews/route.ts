import { z } from "zod";
import { NextResponse } from "next/server";
import { addReview, listReviews } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import { limitRequest } from "@/lib/request-rate-limit";
import { assertDealAccess } from "@/lib/operations";

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(5000),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const d = await assertDealAccess(id, user.organizationId, user.role === "admin");
  if (!d) return NextResponse.json({ error: "Not authorized" }, { status: 404 });
  const items = await listReviews(id, user.organizationId, user.role === "admin");
  return NextResponse.json({ data: items });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("review:user", user.id, 10, 300);
  if (limited) return limited;

  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid review", details: parsed.error.flatten() }, { status: 400 });

  const result = await addReview({
    dealId: id,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
    reviewerName: user.name,
    reviewerUserId: user.id,
    actorOrgId: user.organizationId,
    isAdmin: user.role === "admin",
  });

  if (!result) return NextResponse.json({ error: "Deal must be completed and accessible" }, { status: 403 });

  await writeAuditLog(user, "review_added", "deal", id, null, { rating: parsed.data.rating });
  return NextResponse.json({ data: result }, { status: 201 });
}
