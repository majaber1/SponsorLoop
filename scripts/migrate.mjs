import { readdir, readFile } from "node:fs/promises";
import pg from "pg";

const connectionString = process.env.DATABASE_URL?.replace("sslmode=require", "sslmode=verify-full");
if (!connectionString) throw new Error("DATABASE_URL is required");

const directory = new URL("../sql/migrations/", import.meta.url);
const files = (await readdir(directory)).filter(file => /^\d{3}_[a-z_]+\.sql$/.test(file)).sort();
const client = new pg.Client({ connectionString });
await client.connect();

try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended('sponsorloop.schema_migrations', 0))");
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const { rows } = await client.query("SELECT filename FROM schema_migrations");
  const applied = new Set(rows.map(row => row.filename));
  for (const file of files.filter(file => !applied.has(file))) {
    await client.query(await readFile(new URL(file, directory), "utf8"));
    await client.query("INSERT INTO schema_migrations(filename) VALUES ($1)", [file]);
    console.log(`Applied ${file}`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
