import { NextRequest, NextResponse } from "next/server";
import { matchShowcaseEntities, runShowcaseMatching } from "@/lib/enhanced-matching";

export async function GET(req: NextRequest) {
  const sponsor = req.nextUrl.searchParams.get("sponsor");
  const seeker = req.nextUrl.searchParams.get("seeker");

  if (sponsor && seeker) {
    const result = matchShowcaseEntities(sponsor, seeker);
    if (!result) {
      return NextResponse.json({ error: "One or both entities not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  }

  const results = runShowcaseMatching();
  return NextResponse.json({ matches: results, count: results.length });
}
