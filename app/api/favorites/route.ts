import { z } from "zod";
import { NextResponse } from "next/server";
import { getFavorites, toggleFavorite } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { limitRequest } from "@/lib/request-rate-limit";

const toggleSchema = z.object({
  opportunityId: z.string().min(1),
});

export async function GET() {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  const items = await getFavorites(user.id);
  return NextResponse.json({ data: items });
}

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("favorite:user", user.id, 60, 60);
  if (limited) return limited;

  const parsed = toggleSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "opportunityId required" }, { status: 400 });
  const result = await toggleFavorite(parsed.data.opportunityId, user.id);
  return NextResponse.json({ data: result });
}
