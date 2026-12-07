import { clientAddress, limitRequest } from "@/lib/request-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { register } from "@/lib/repository";
import { setSession } from "@/lib/session";
import { query } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";

const PILOT_CAPS: Record<string, number> = {
  advertiser: 10,
  owner: 60,
  agency: 10,
};

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2),
  organizationName: z.string().min(2),
  role: z.enum(["advertiser", "owner", "agency"])
});

export async function POST(request: Request) {
  const ipLimit = await limitRequest("sign-up:ip", clientAddress(request), 20, 600);
  if (ipLimit) return ipLimit;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) {
    const accountLimit = await limitRequest("sign-up:account", parsed.data.email.toLowerCase(), 6, 600);
    if (accountLimit) return accountLimit;
  }
  if (!parsed.success) return NextResponse.json({ error: "Invalid registration payload", details: parsed.error.flatten() }, { status: 400 });

  const cap = PILOT_CAPS[parsed.data.role];
  if (cap != null) {
    const { rows } = await query<{ count: string }>(
      "SELECT COUNT(DISTINCT m.organization_id)::text AS count FROM memberships m WHERE m.role = $1",
      [parsed.data.role],
    );
    if (Number(rows[0]?.count ?? 0) >= cap) {
      return NextResponse.json(
        { error: `Closed pilot: ${parsed.data.role} enrollment is full (${cap} organizations)` },
        { status: 403 },
      );
    }
  }

  try {
    const user = await register(parsed.data);
    await setSession(user);
    await writeAuditLog(user, "user_registered", "user", user.id, null, { role: parsed.data.role });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 409 });
  }
}
