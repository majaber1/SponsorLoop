import { Pool, type QueryResultRow } from "pg";

const globalForDb = globalThis as unknown as { sponsorLoopPool?: Pool };

export const databaseEnabled = Boolean(process.env.DATABASE_URL);
const connectionString = process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full");

export const pool = databaseEnabled
  ? globalForDb.sponsorLoopPool ?? new Pool({ connectionString, max: 10 })
  : null;

if (process.env.NODE_ENV !== "production" && pool) globalForDb.sponsorLoopPool = pool;

let dbReachable: boolean | null = null;

export async function isDatabaseReachable(): Promise<boolean> {
  if (!pool) return false;
  if (dbReachable !== null) return dbReachable;
  try {
    await pool.query("SELECT 1");
    dbReachable = true;
  } catch {
    dbReachable = false;
    setTimeout(() => { dbReachable = null; }, 30_000);
  }
  return dbReachable;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []) {
  if (!pool) throw new Error("DATABASE_URL is not configured");
  return pool.query<T>(text, values);
}
