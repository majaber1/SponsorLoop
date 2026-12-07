import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { databaseEnabled, query } from "./db";

export async function limitRequest(action: string, scope: string, max: number, windowSeconds = 60) {
  if (!databaseEnabled) return null;
  const bucket = action + ":" + createHash("sha256").update(scope).digest("hex");
  const { rows: [row] } = await query<{ hits: number }>(
    `INSERT INTO request_rate_limits (bucket, window_start, hits)
     VALUES ($1, to_timestamp(floor(extract(epoch FROM now()) / $2::integer) * $2::integer), 1)
     ON CONFLICT (bucket, window_start) DO UPDATE SET hits = LEAST(request_rate_limits.hits + 1, $3::integer + 1)
     RETURNING hits`,
    [bucket, windowSeconds, max],
  );
  return row.hits > max
    ? NextResponse.json({ error: "rate_limit_exceeded" }, { status: 429, headers: { "Retry-After": String(windowSeconds) } })
    : null;
}

export function clientAddress(request: Request) {
  if (process.env.VERCEL) return request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return "local";
}
