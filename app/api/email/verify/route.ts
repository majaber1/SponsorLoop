import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { requestEmailVerification, confirmEmailVerification } from "@/lib/email";
import { writeAuditLog } from "@/lib/audit";
import { limitRequest } from "@/lib/request-rate-limit";

const requestSchema = z.object({
  action: z.literal("request"),
  email: z.string().email().max(254),
});

const confirmSchema = z.object({
  action: z.literal("confirm"),
  token: z.string().min(32).max(128),
});

const bodySchema = z.discriminatedUnion("action", [requestSchema, confirmSchema]);

export async function POST(request: Request) {
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limited = await limitRequest("email-verify:user", user.id, 5, 3600);
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request", details: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.action === "request") {
    const result = await requestEmailVerification(user, parsed.data.email);
    if (!result) return NextResponse.json({ error: "Verification request failed" }, { status: 500 });
    return NextResponse.json({ ok: true, message: "Verification email queued" }, { status: 201 });
  }

  if (parsed.data.action === "confirm") {
    const result = await confirmEmailVerification(parsed.data.token);
    if (!result) return NextResponse.json({ error: "Invalid or expired verification token" }, { status: 400 });
    await writeAuditLog(user, "email_verified", "user", user.id, null, { email: result.email });
    return NextResponse.json({ ok: true, email: result.email });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
