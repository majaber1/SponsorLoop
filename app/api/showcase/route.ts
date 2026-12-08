import { NextRequest, NextResponse } from "next/server";
import { listShowcaseEntities, seedShowcaseEntities } from "@/lib/showcase";
import { databaseEnabled } from "@/lib/db";

export async function GET(req: NextRequest) {
  if (!databaseEnabled) {
    const { SHOWCASE_SPONSORS, SHOWCASE_SEEKERS } = await import("@/lib/showcase");
    return NextResponse.json({
      sponsors: SHOWCASE_SPONSORS,
      seekers: SHOWCASE_SEEKERS,
      source: "static",
    });
  }

  const entityType = req.nextUrl.searchParams.get("type") ?? undefined;
  const entities = await listShowcaseEntities({ entityType });
  return NextResponse.json({ entities, source: "database" });
}

export async function POST() {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  const result = await seedShowcaseEntities();
  return NextResponse.json(result);
}
