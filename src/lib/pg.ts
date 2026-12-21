import "server-only";
import pg from "pg";
import { dbConfig, searchPathSql } from "../../scripts/db-config.mjs";

/**
 * One connection pool per server process. DATE columns come back as
 * "YYYY-MM-DD" strings (no time-zone shift); timestamps come back as Date and
 * are converted to ISO strings by the table mapper.
 *
 * The database is the local PostgreSQL, or RF Health's Supabase project when
 * SUPABASE_DB_URL is set (see scripts/db-config.mjs). Every connection works
 * inside the Hair & Scalp schema only.
 */
pg.types.setTypeParser(1082, (v: string) => v);

const g = globalThis as unknown as { __hsPool?: pg.Pool };

/**
 * A connection that switches to the Hair & Scalp schema as part of
 * connecting, so the setting is in place before the pool hands it out.
 */
function clientFor(schema: string) {
  const sql = searchPathSql(schema);
  class SchemaClient extends pg.Client {
    // pg-pool calls connect(callback); other callers may await connect().
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    override connect(callback?: any): any {
      const ready = super.connect().then(() => super.query(sql)).then(() => this);
      if (!callback) return ready;
      ready.then(() => callback(null, this), (err: Error) => callback(err));
    }
  }
  return SchemaClient as unknown as typeof pg.Client;
}

export function pool(): pg.Pool {
  if (!g.__hsPool) {
    const cfg = dbConfig();
    const p = new pg.Pool({
      connectionString: cfg.connectionString,
      ssl: cfg.ssl || undefined,
      // Small pools: on Vercel many short-lived instances share the pooler.
      max: cfg.target === "supabase" ? (cfg.setSearchPath ? 5 : 3) : 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      ...(cfg.setSearchPath ? { Client: clientFor(cfg.schema) } : {}),
    });
    p.on("error", (e) => console.error("[db] idle connection error:", e.message));
    console.info(`[db] ${cfg.target} database at ${cfg.host}, schema "${cfg.schema}"${cfg.ssl ? (cfg.verifiedSsl ? ", SSL verified" : ", SSL") : ""}`);
    g.__hsPool = p;
  }
  return g.__hsPool;
}

export async function q<T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query<T>(sql, params)).rows;
}

export type Queryable = Pick<pg.PoolClient, "query">;
