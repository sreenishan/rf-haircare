// Read-only connection check: which database Hair & Scalp will use, whether it
// can connect, and what is already in its schema. Changes nothing.
//
//   npm run db:check
import pg from "pg";
import { dbConfig, searchPathSql } from "./db-config.mjs";

let cfg;
try {
  cfg = dbConfig();
} catch (e) {
  console.error(`Not configured: ${e.message}`);
  process.exit(1);
}

console.log(`Target:  ${cfg.target === "supabase" ? "Supabase (SUPABASE_DB_URL)" : "local PostgreSQL (DATABASE_URL)"}`);
console.log(`Host:    ${cfg.host}:${cfg.port}`);
console.log(`Schema:  ${cfg.schema}`);
console.log(`SSL:     ${cfg.ssl ? (cfg.verifiedSsl ? "on, certificate verified" : "on, encrypted (certificate not verified; set DATABASE_SSL_CA to verify)") : "off"}`);
if (cfg.target === "supabase" && cfg.port === "6543") {
  console.log("Pooler:  transaction (port 6543). The database user must have search_path set to the schema (hair_scalp_app does).");
}

const client = new pg.Client({ connectionString: cfg.connectionString, ssl: cfg.ssl || undefined, connectionTimeoutMillis: 15_000 });
try {
  await client.connect();
} catch (e) {
  console.error(`\nCould not connect: ${e.message}`);
  if (/password authentication/i.test(e.message)) console.error("Check the database password in the URI (Supabase > Project Settings > Database).");
  if (/ENOTFOUND|getaddrinfo/i.test(e.message)) console.error("The host name was not found. Copy the URI again from Supabase > Connect.");
  if (/self-signed|certificate/i.test(e.message)) console.error("The SSL certificate could not be verified. Check DATABASE_SSL_CA or remove it.");
  process.exit(1);
}
try {
  const [{ version, usr }] = (await client.query("SELECT split_part(version(), ' on ', 1) AS version, current_user AS usr")).rows;
  console.log(`\nConnected as ${usr} · ${version}`);
  const [{ exists }] = (await client.query("SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS exists", [cfg.schema])).rows;
  if (!exists) {
    console.log(`Schema "${cfg.schema}" does not exist yet. "npm run db:migrate" creates it with the Hair & Scalp tables.`);
  } else {
    await client.query(searchPathSql(cfg.schema));
    const tables = (await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY 1", [cfg.schema])).rows.map((r) => r.table_name);
    console.log(`Schema "${cfg.schema}": ${tables.length} table(s).`);
    if (tables.includes("schema_migrations")) {
      const migs = (await client.query("SELECT name FROM schema_migrations ORDER BY name")).rows.map((r) => r.name);
      console.log(`Migrations applied: ${migs.length ? migs.join(", ") : "none"}`);
    }
    if (tables.includes("users")) {
      const [{ n }] = (await client.query("SELECT count(*)::int AS n FROM users WHERE role <> 'patient'")).rows;
      console.log(`Clinic users: ${n}${n === 0 ? " (first run will open the setup page)" : ""}`);
    }
  }
  console.log("\nConnection OK.");
} finally {
  await client.end();
}
