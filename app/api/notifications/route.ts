import { z } from "zod";
import { NextResponse } from "next/server";
import { listNotifications, markNotificationRead } from "@/lib/repository";
import { getSession } from "@/lib/session";

const markReadSchema = z.object({
  id: z.string().min(1),
});

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const items = await listNotifications(user.id);
  return NextResponse.json({ data: items });
}

export async function PATCH(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const parsed = markReadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid notification id" }, { status: 400 });
  const result = await markNotificationRead(parsed.data.id, user.id);
  return result ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found" }, { status: 404 });
}
