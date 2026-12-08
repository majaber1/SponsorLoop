import { NextResponse } from "next/server";
import { databaseEnabled, query } from "@/lib/db";

export async function GET() {
  let database = process.env.NODE_ENV === "production" ? "not_configured" : "demo";
  let schema = databaseEnabled ? "unknown" : "not_configured";
  if (databaseEnabled) {
    try {
      const check = await query<{ migrated: boolean }>(
        `SELECT to_regclass('web_sessions') IS NOT NULL
            AND to_regclass('request_rate_limits') IS NOT NULL
            AND to_regclass('campaigns') IS NOT NULL
            AND to_regclass('deals') IS NOT NULL
            AND to_regclass('creative_submissions') IS NOT NULL
            AND to_regclass('agreements') IS NOT NULL
            AS migrated`,
      );
      schema = check.rows[0]?.migrated ? "ready" : "migration_required";
      database = "connected";
    } catch {
      database = "error";
    }
  }

  const r2Configured = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET",
  ].every((key) => Boolean(process.env[key]));

  return NextResponse.json({
    status: database === "error" || database === "not_configured" || schema === "migration_required" ? "degraded" : "ok",
    app: "SponsorLoop",
    version: "2.0.0",
    database,
    schema,
    ai: process.env.OPENAI_API_KEY ? "openai-configured" : "deterministic-fallback",
    aiModel: process.env.OPENAI_MODEL || "gpt-5.4-mini",
    storage: r2Configured ? "configured" : "not_configured",
    storageProvider: r2Configured ? "cloudflare-r2" : "none",
    payments: process.env.PAYMENT_PROVIDER_URL && process.env.PAYMENT_PROVIDER_TOKEN ? "configured" : "not_configured",
    esign: process.env.ESIGN_PROVIDER_URL && process.env.ESIGN_PROVIDER_TOKEN ? "configured" : "not_configured"
  });
}
