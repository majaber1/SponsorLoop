import { NextResponse } from "next/server";
import { databaseEnabled, query } from "@/lib/db";

const ENSURE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS web_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_web_sessions_expiry ON web_sessions(expires_at);
CREATE TABLE IF NOT EXISTS request_rate_limits (
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL CHECK (hits > 0),
  PRIMARY KEY (bucket, window_start)
);
CREATE INDEX IF NOT EXISTS idx_request_rate_limits_window ON request_rate_limits(window_start);
`;

export async function GET() {
  let database = process.env.NODE_ENV === "production" ? "not_configured" : "demo";
  let schema = databaseEnabled ? "unknown" : "not_configured";
  if (databaseEnabled) {
    try {
      const check = await query<{ migrated: boolean }>(
        "SELECT to_regclass('web_sessions') IS NOT NULL AND to_regclass('request_rate_limits') IS NOT NULL AS migrated",
      );
      if (!check.rows[0]?.migrated) {
        await query(ENSURE_SCHEMA_SQL);
      }
      const recheck = await query<{ migrated: boolean }>(
        "SELECT to_regclass('web_sessions') IS NOT NULL AND to_regclass('request_rate_limits') IS NOT NULL AS migrated",
      );
      schema = recheck.rows[0]?.migrated ? "ready" : "migration_required";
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
