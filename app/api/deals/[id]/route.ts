import { NextResponse } from "next/server";
import { z } from "zod";
import { updateDealStage } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { DEAL_STAGES } from "@/lib/operations";
import { limitRequest } from "@/lib/request-rate-limit";

const schema = z.object({ stage: z.enum(DEAL_STAGES) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("stage:user", user.id, 30, 60);
  if (limited) return limited;

  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid stage" }, { status: 400 });

  const result = await updateDealStage(id, parsed.data.stage, user);
  if (!result) return NextResponse.json({ error: "Deal not found" }, { status: 404 });
  if (result.status === "conflict") return NextResponse.json({ error: "Invalid stage transition" }, { status: 409 });
  return NextResponse.json({ data: result.data });
}
