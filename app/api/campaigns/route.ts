import { NextResponse } from "next/server";
import { z } from "zod";
import { createCampaign } from "@/lib/repository";
import { getSession } from "@/lib/session";
import { databaseEnabled } from "@/lib/db";
import { limitRequest } from "@/lib/request-rate-limit";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ title: z.string().min(3), objective: z.string().min(2), budget: z.number().positive(), city: z.string().optional(), categories: z.array(z.enum(["events", "creators", "podcasts", "sports", "digital", "ooh", "community", "gaming"])).optional(), audience: z.array(z.string()).optional(), startsOn: z.iso.date().optional(), endsOn: z.iso.date().optional() }).refine(value => !value.startsOn || !value.endsOn || value.startsOn <= value.endsOn, { path: ["endsOn"], message: "End date must follow the start date" });
export async function POST(request: Request) {
  const user = await getSession();
  if ((process.env.NODE_ENV === "production" || databaseEnabled) && !user) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (databaseEnabled && user && !["advertiser","agency","admin"].includes(user.role)) return NextResponse.json({ error: "Advertiser or agency role required" }, { status: 403 });
  if (user) {
    const limited = await limitRequest("campaign:user", user.id, 20, 300);
    if (limited) return limited;
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid campaign", details: parsed.error.flatten() }, { status: 400 });
  try {
    const data = await createCampaign(parsed.data, user?.organizationId, user?.id);
    if (user && data?.id) {
      await writeAuditLog(user, "campaign_created", "campaign", data.id, null, { title: parsed.data.title, budget: parsed.data.budget });
    }
    return NextResponse.json({ data }, { status: 201 });
  }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Create failed" }, { status: 500 }); }
}
