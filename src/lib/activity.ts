import "server-only";
import { pool, q } from "./pg";
import type { SignedInUser } from "./auth";

/** The activity log: what the team changed, who signed in, and who opened which patient record. */

export const OPENED = "Opened a patient record";

/**
 * Notes that someone on the team opened a patient record: once per person and
 * patient in half an hour, so moving between the tabs does not fill the log.
 */
export async function recordOpened(user: SignedInUser, patientId: number) {
  const seen = `SELECT 1 FROM audit_log WHERE patient_id = $1 AND by_name = $2 AND action = $3 AND logged_at > now() - interval '30 minutes' LIMIT 1`;
  const key = [patientId, user.name, OPENED];
  try {
    if ((await q(seen, key)).length) return;
    const c = await pool().connect();
    try {
      await c.query("BEGIN");
      // The same lock and counter as tx() in store.ts, so ids never clash.
      await c.query("SELECT pg_advisory_xact_lock(hashtext('hair_scalp_write'))");
      if (!(await c.query(seen, key)).rowCount) {
        const id = (await c.query("INSERT INTO app_counter (name, value) VALUES ('audit', 1) ON CONFLICT (name) DO UPDATE SET value = app_counter.value + 1 RETURNING value")).rows[0].value;
        await c.query("INSERT INTO audit_log (id, logged_at, by_name, action, patient_id, detail) VALUES ($1, now(), $2, $3, $4, '')", [id, user.name, OPENED, patientId]);
      }
      await c.query("COMMIT");
    } catch (e) {
      await c.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      c.release();
    }
  } catch (e) {
    // The doctor still gets the record; the missing line shows in the server log.
    console.error("[activity] opening a record was not logged:", e instanceof Error ? e.message : e);
  }
}

export const KINDS = [
  ["all", "Everything"],
  ["opened", "Records opened"],
  ["changes", "Changes"],
  ["signin", "Sign-ins and passwords"],
] as const;

const SIGN_IN = "(a.action LIKE 'Signed in%' OR a.action LIKE 'Password%' OR a.action LIKE 'Patient app signed in%')";
const WHERE: Record<string, string> = {
  opened: `a.action = '${OPENED}'`,
  changes: `a.action <> '${OPENED}' AND NOT ${SIGN_IN}`,
  signin: SIGN_IN,
};

export const PAGE = 50;
export type LogFilter = { kind: string; who: string; q: string; from: string; to: string; page: number };
type LogRow = { id: number; logged_at: Date; by_name: string; action: string; patient_id: number | null; detail: string; patient: string | null; patient_status: string | null };

/** Turns typed text into a "contains" pattern in which % and _ are ordinary letters. */
export const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00`).getTime());

/** `clinics` limits the log to patients of these clinics; without it, everything shows. */
export async function activityLog(f: LogFilter, clinics?: number[]) {
  const params: unknown[] = [];
  const p = (v: unknown) => `$${params.push(v)}`;
  const where: string[] = [];
  if (clinics) where.push(`p.clinic_id = ANY(${p(clinics)})`);
  if (Object.hasOwn(WHERE, f.kind)) where.push(WHERE[f.kind]);
  if (f.who) where.push(`a.by_name = ${p(f.who)}`);
  if (f.q) {
    const like = p(contains(f.q));
    where.push(`(p.name ILIKE ${like} OR a.action ILIKE ${like} OR a.detail ILIKE ${like})`);
  }
  if (isDate(f.from)) where.push(`a.logged_at >= ${p(new Date(`${f.from}T00:00:00`))}`);
  if (isDate(f.to)) {
    const end = new Date(`${f.to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    where.push(`a.logged_at < ${p(end)}`);
  }
  const base = `FROM audit_log a LEFT JOIN patients p ON p.id = a.patient_id ${where.length ? `WHERE ${where.join(" AND ")}` : ""}`;
  const [rows, [{ n }], people] = await Promise.all([
    q<LogRow>(`SELECT a.id, a.logged_at, a.by_name, a.action, a.patient_id, a.detail, p.name AS patient, p.status AS patient_status ${base} ORDER BY a.logged_at DESC, a.id DESC LIMIT ${PAGE} OFFSET ${(f.page - 1) * PAGE}`, params),
    q<{ n: number }>(`SELECT count(*)::int AS n ${base}`, params),
    q<{ by_name: string }>("SELECT DISTINCT by_name FROM audit_log ORDER BY by_name"),
  ]);
  return { rows, total: n, people: people.map((x) => x.by_name) };
}
