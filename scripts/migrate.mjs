// Applies pending SQL migrations from db/migrations in name order.
// Each file runs once, inside its own transaction, and is recorded in
// schema_migrations. Migrations only add; nothing here drops data.
//
//   npm run db:migrate   (the database chosen in .env: SUPABASE_DB_URL when
//                         set, otherwise DATABASE_URL; see db-config.mjs)
//
// Every table is created inside the Hair & Scalp schema ("hair_scalp" on
// Supabase), so RF Health's own tables are never touched.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { dbConfig, searchPathSql } from "./db-config.mjs";

let cfg;
try {
  cfg = dbConfig();
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const dir = join(process.cwd(), "db", "migrations");
const client = new pg.Client({ connectionString: cfg.connectionString, ssl: cfg.ssl || undefined, connectionTimeoutMillis: 15_000 });
await client.connect();
console.log(`${cfg.target} database at ${cfg.host}, schema "${cfg.schema}"`);
try {
  if (cfg.schema !== "public") await client.query(`CREATE SCHEMA IF NOT EXISTS "${cfg.schema}"`);
  await client.query(searchPathSql(cfg.schema));
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  let applied = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = readFileSync(join(dir, f), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]);
      await client.query("COMMIT");
      console.log(`applied ${f}`);
      applied++;
    } catch (e) {
      await client.query("ROLLBACK");
      console.error(`failed ${f}: ${e.message}`);
      process.exit(1);
    }
  }
  console.log(applied ? `${applied} migration(s) applied.` : "Database is up to date.");
} finally {
  await client.end();
}
