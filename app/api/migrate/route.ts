import { NextResponse } from "next/server";
import { databaseEnabled, query } from "@/lib/db";
import fs from "fs";
import path from "path";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("run") !== "1") {
    return NextResponse.json({ error: "pass ?run=1" }, { status: 400 });
  }
  return runMigrations();
}

async function runMigrations() {
  if (!databaseEnabled) {
    return NextResponse.json(
      { error: "database not configured" },
      { status: 503 },
    );
  }

  const dbNameResult = await query<{ current_database: string }>(
    "SELECT current_database()",
  );
  const dbName = dbNameResult.rows[0]?.current_database ?? "";
  if (["production", "postgres"].includes(dbName)) {
    return NextResponse.json(
      { error: `refused: will not run on "${dbName}"` },
      { status: 403 },
    );
  }

  const migrationsDir = path.join(process.cwd(), "sql", "migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f: string) => f.endsWith(".sql"))
    .sort();

  const results: { file: string; status: string }[] = [];
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    try {
      await query(sql);
      results.push({ file, status: "applied" });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      results.push({ file, status: `error: ${msg}` });
    }
  }

  const tableCount = await query<{ count: string }>(
    "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'",
  );

  return NextResponse.json({
    ok: true,
    database: dbName,
    tables: Number(tableCount.rows[0]?.count ?? 0),
    migrations: results,
  });
}
