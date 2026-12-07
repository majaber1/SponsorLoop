import { NextResponse } from "next/server";
import { z } from "zod";
import { listSponsorshipRequests, createSponsorshipRequest } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { databaseEnabled } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";

const input = z.object({
  organizationNameAr: z.string().trim().min(2).max(200).optional(),
  organizationNameEn: z.string().trim().min(2).max(200),
  titleAr: z.string().trim().min(3).max(200),
  titleEn: z.string().trim().min(3).max(200),
  descriptionAr: z.string().max(5000).default(""),
  descriptionEn: z.string().max(5000).default(""),
  category: z.enum(["events","creators","podcasts","sports","digital","ooh","community","gaming","athletes","hackathons","clubs"]).default("events"),
  city: z.string().trim().min(2).max(100).default("Riyadh"),
  budgetRange: z.string().trim().min(1).max(100).default("10K–50K SAR"),
  audienceSize: z.number().int().nonnegative().max(100_000_000).default(10000),
});

export async function GET() {
  return NextResponse.json({ data: await listSponsorshipRequests() });
}

export async function POST(request: Request) {
  const user = await getSession();
  if ((process.env.NODE_ENV === "production" || databaseEnabled) && !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (databaseEnabled && user && !["owner", "agency", "admin"].includes(user.role)) {
    return NextResponse.json({ error: "Streamer or agency role required" }, { status: 403 });
  }
  if (user) {
    const limited = await limitRequest("request:user", user.id, 10, 300);
    if (limited) return limited;
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid sponsorship request" }, { status: 400 });
  const data = await createSponsorshipRequest({
    ...parsed.data,
    organizationNameAr: parsed.data.organizationNameAr ?? parsed.data.organizationNameEn,
    organizationId: user?.organizationId,
  });
  if (user && data?.id) {
    await writeAuditLog(user, "request_created", "sponsorship_request", data.id, null, { category: parsed.data.category });
  }
  return NextResponse.json({ data }, { status: 201 });
}
