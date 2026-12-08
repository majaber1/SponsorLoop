import { NextResponse } from "next/server";
import { databaseEnabled, query } from "@/lib/db";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("run") !== "1") {
    return NextResponse.json({ error: "pass ?run=1" }, { status: 400 });
  }
  return runMigrations();
}

async function runMigrations() {
  if (!databaseEnabled) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }
  try {
    const { rows: dbInfo } = await query<{ current_database: string }>(
      "SELECT current_database()",
    );
    const dbName = dbInfo[0].current_database;

    if (dbName === "sponsorloop" || dbName === "production" || dbName === "postgres") {
      return NextResponse.json(
        { error: "Refusing to migrate — database looks like production", database: dbName },
        { status: 403 },
      );
    }

    const migrationsDir = join(process.cwd(), "sql", "migrations");
    const files = readdirSync(migrationsDir)
      .filter((f: string) => f.endsWith(".sql"))
      .sort();

    const results: { file: string; status: string }[] = [];

    for (const file of files) {
      try {
        const sql = readFileSync(join(migrationsDir, file), "utf-8");
        await query(sql);
        results.push({ file, status: "applied" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ file, status: `error: ${msg}` });
      }
    }

    const { rows: tableCount } = await query<{ cnt: string }>(
      "SELECT count(*)::text AS cnt FROM information_schema.tables WHERE table_schema = 'public'",
    );

    return NextResponse.json({
      ok: true,
      database: dbName,
      tables: Number(tableCount[0].cnt),
      migrations: results,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
