import { limitRequest } from "@/lib/request-rate-limit";
import { NextResponse } from "next/server";
import { addDealMessage, listDealMessages, listDeals } from "@/lib/repository";
import { getSession } from "@/lib/session";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user=await getSession(); if(!user) return NextResponse.json({error:"Authentication required"},{status:401});
  const deal = (await listDeals(user.organizationId, user.role === "admin")).find(item => item.id === id);
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  const items = await listDealMessages(id,user.organizationId,user.role==="admin");
  return NextResponse.json({ data: items });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user=await getSession(); if(!user) return NextResponse.json({error:"Authentication required"},{status:401});
  const limited = await limitRequest("message:user", user.id, 30);
  if (limited) return limited;
  const { message } = await request.json().catch(() => ({}));
  const deal = (await listDeals(user.organizationId, user.role === "admin")).find(item => item.id === id);
  if (!deal) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  if (typeof message !== "string" || !message.trim() || message.length > 5000) return NextResponse.json({ error: "message required" }, { status: 400 });
  const result = await addDealMessage({ dealId: id, senderName: user.name, senderRole: deal.sellerOrgId === user.organizationId ? "seller" : deal.buyerOrgId === user.organizationId ? "buyer" : "system", message:message.trim(), senderUserId:user.id,actorOrgId:user.organizationId,isAdmin:user.role==="admin" });
  return result?NextResponse.json({ data: result },{status:201}):NextResponse.json({error:"Not authorized"},{status:403});
}
