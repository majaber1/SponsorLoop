import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { canActivateCampaign } from "@/lib/commercial-activation";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const channel = body.channel as string | undefined;

  const result = await canActivateCampaign(session.organizationId, id, channel);

  if (!result.allowed) {
    return NextResponse.json(
      { error: "activation_blocked", reason: result.reason },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true, activated: true });
}
