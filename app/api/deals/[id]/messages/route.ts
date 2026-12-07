import { z } from "zod";
import { limitRequest } from "@/lib/request-rate-limit";
import { NextResponse } from "next/server";
import { addDealMessage, listDealMessages, listDeals } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";

const messageSchema = z.object({
  message: z.string().trim().min(1).max(5000),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const deal = (await listDeals(user.organizationId, user.role === "admin")).find((item) => item.id === id);
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  const items = await listDealMessages(id, user.organizationId, user.role === "admin");
  return NextResponse.json({ data: items });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("message:user", user.id, 30);
  if (limited) return limited;

  const parsed = messageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid message", details: parsed.error.flatten() }, { status: 400 });

  const deal = (await listDeals(user.organizationId, user.role === "admin")).find((item) => item.id === id);
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });

  const senderRole = deal.sellerOrgId === user.organizationId ? "seller" : deal.buyerOrgId === user.organizationId ? "buyer" : "system";
  const result = await addDealMessage({
    dealId: id,
    senderName: user.name,
    senderRole,
    message: parsed.data.message,
    senderUserId: user.id,
    actorOrgId: user.organizationId,
    isAdmin: user.role === "admin",
  });

  if (!result) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  await writeAuditLog(user, "message_sent", "deal", id, null, { senderRole });
  return NextResponse.json({ data: result }, { status: 201 });
}
