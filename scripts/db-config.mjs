// Which database Hair & Scalp uses, shared by the app (src/lib/pg.ts) and the
// scripts (migrate, check). Plain JavaScript so both can import it.
//
//   SUPABASE_DB_URL  When set, the app uses RF Health's Supabase project.
//                    On this PC: the "Session pooler" URI (port 5432) as the
//                    postgres user (migrations and backups need it).
//                    On Vercel: the "Transaction pooler" URI (port 6543) as
//                    the limited hair_scalp_app user, whose default
//                    search_path is the hair_scalp schema.
//   DATABASE_URL     Otherwise, this database (the local PostgreSQL).
//   DB_SCHEMA        Schema for every Hair & Scalp table. Defaults to
//                    "hair_scalp" on Supabase, so RF Health's own tables in
//                    "public" are never read or changed; "public" locally.
//   DATABASE_SSL_CA  Optional path to the Supabase CA certificate
//                    (Database settings > SSL). With it the server's
//                    certificate is verified; without it the connection is
//                    still encrypted but the certificate is not checked.
import { readFileSync } from "node:fs";

const SCHEMA_RE = /^[a-z_][a-z0-9_]{0,62}$/;

export function dbConfig(env = process.env) {
  const supabase = (env.SUPABASE_DB_URL ?? "").trim();
  const raw = supabase || (env.DATABASE_URL ?? "").trim();
  if (!raw) throw new Error("No database is configured. Set DATABASE_URL (local) or SUPABASE_DB_URL in .env.");

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${supabase ? "SUPABASE_DB_URL" : "DATABASE_URL"} is not a valid postgresql:// URL. If the password has special characters, URL-encode them.`);
  }
  const target = supabase ? "supabase" : "local";
  const schema = (env.DB_SCHEMA || url.searchParams.get("schema") || (supabase ? "hair_scalp" : "public")).trim();
  if (!SCHEMA_RE.test(schema)) throw new Error(`DB_SCHEMA "${schema}" is not a valid schema name.`);
  if (target === "supabase" && schema === "public") {
    throw new Error('Refusing to use the "public" schema on Supabase: RF Health\'s own tables live there. Set DB_SCHEMA=hair_scalp.');
  }

  const sslmode = url.searchParams.get("sslmode");
  // These are handled here, not by the driver.
  for (const k of ["schema", "sslmode", "sslrootcert", "sslcert", "sslkey", "pgbouncer"]) url.searchParams.delete(k);

  let ssl = false;
  if (target === "supabase" || (sslmode && sslmode !== "disable" && sslmode !== "prefer")) {
    const caPath = (env.DATABASE_SSL_CA ?? "").trim();
    ssl = caPath ? { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true } : { rejectUnauthorized: false };
  }

  // The transaction pooler hands each statement to any server connection,
  // so a per-connection SET would not stick; there the database user's own
  // default search_path (set when the user was created) is used instead.
  const port = url.port || "5432";
  return {
    target,
    schema,
    setSearchPath: port !== "6543",
    ssl,
    verifiedSsl: Boolean(ssl && ssl.rejectUnauthorized),
    host: url.hostname,
    port,
    connectionString: url.toString(),
  };
}

/** The statement every new connection runs first. */
export function searchPathSql(schema) {
  return `SET search_path TO "${schema}"`;
}
