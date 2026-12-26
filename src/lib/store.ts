import "server-only";
import { cache } from "react";
import { join } from "node:path";
import { pool, type Queryable } from "./pg";
import { getCurrentUser } from "./auth";
import { checkClinics, clinicById, clinicDetails, clinicsOf, onlyClinics } from "./clinics";
import { pickedClinic } from "./clinic-pick";
import type { AuditEntry, Settings, Store, Templates } from "./types";

/**
 * PostgreSQL-backed store.
 *
 * Pages read a snapshot of the clinic's records with `await db()` (once per
 * request) and work on it with plain array functions. Writes go through
 * `tx()`: inside one database transaction, holding a clinic-wide write lock,
 * it loads a fresh snapshot, lets the caller change it, and writes back only
 * the rows that were added, changed or removed.
 *
 * Large, append-only tables are loaded partially (recent dose logs, the
 * latest audit entries). Rows that were not loaded are never deleted by a
 * diff; code that must remove them (erasure) runs explicit SQL through the
 * `sql` callback of `tx()`.
 */

export const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), "data");

type ColType = "int" | "text" | "bool" | "ts" | "date" | "json";
type Col = { key: string; col: string; type: ColType };
type TableName = Exclude<keyof Store, "seq" | "all" | "templates" | "settings">;

interface Spec {
  table: string;
  cols: Col[];
  /** Columns that identify a row. */
  pk: string[];
  /** ORDER BY for loading, matching how the screens expect the list. */
  order: string;
  /** Optional WHERE for tables loaded partially. */
  where?: string;
  limit?: number;
}

const snake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

/** "id:int name dueDate:date by=by_name" → column list. */
function cols(def: string): Col[] {
  return def.split(/\s+/).filter(Boolean).map((d) => {
    const [left, col] = d.split("=");
    const [key, type = "text"] = left.split(":");
    return { key, col: col ?? snake(key), type: type as ColType };
  });
}

const SPECS: Record<TableName | "packagePayments", Spec> = {
  clinics: { table: "clinics", cols: cols("id:int name code address phone createdAt:ts"), pk: ["id"], order: "id" },
  users: {
    table: "users",
    cols: cols("id:int username name role title patientId:int active:bool createdAt:ts clinicIds:json permissions:json weeklyOff:json qualifications registrationNo speciality experienceYears:int signatureFile"),
    pk: ["id"],
    order: "id",
  },
  leaves: {
    table: "doctor_leave",
    cols: cols("id:int doctorId:int kind fromDate:date toDate:date fromMin:int toMin:int clinicId:int note addedBy addedAt:ts"),
    pk: ["id"],
    order: "from_date, id",
    where: "to_date >= current_date - 400",
  },
  patients: {
    table: "patients",
    cols: cols("id:int uhid name age:int sex phone city source doctorId:int enrolledAt:ts status abhaNumber appActivatedAt:ts appCode appCodeAt:ts appCodeTries:int pattern clinicId:int"),
    pk: ["id"],
    order: "id",
  },
  skinReferrals: {
    table: "skin_referrals",
    cols: cols("id:int uhid name age:int sex phone city concern referredAt:ts referredBy status patientId:int clinicId:int"),
    pk: ["id"],
    order: "id",
  },
  intakes: { table: "intakes", cols: cols("id:int patientId:int source submittedAt:ts answers:json"), pk: ["id"], order: "id" },
  caseSheets: {
    table: "case_sheets",
    cols: cols("id:int patientId:int doctorId:int visitDate:date pullTest pullTestHairs:int scalpFindings:json trichoscopy diagnosis notes signedAt:ts"),
    pk: ["id"],
    order: "id",
  },
  gradings: { table: "gradings", cols: cols("id:int patientId:int doctorId:int date:date scale value saltRegions:json"), pk: ["id"], order: "id" },
  photos: { table: "photos", cols: cols("id:int patientId:int view source takenAt:ts takenBy file quality:json alignment:json"), pk: ["id"], order: "id" },
  plans: {
    table: "plans",
    cols: cols("id:int patientId:int doctorId:int createdAt:ts regimenName items:json labs:json advice active:bool"),
    pk: ["id"],
    order: "id",
  },
  doseLogs: {
    table: "dose_logs",
    cols: cols("id:int patientId:int planId:int itemName date:date time loggedAt:ts"),
    pk: ["id"],
    order: "id",
    // Recent logs (adherence, today's doses) and each patient's first month
    // (the month-one logging metric). Older logs stay in the database.
    where: `date >= current_date - 90 OR date < (SELECT p.enrolled_at::date + 35 FROM patients p WHERE p.id = dose_logs.patient_id)`,
  },
  packages: {
    table: "packages",
    cols: cols("id:int patientId:int name sessionType totalSessions:int price:int createdAt:ts createdBy status invoiceNo"),
    pk: ["id"],
    order: "id",
  },
  packagePayments: {
    table: "package_payments",
    cols: cols("packageId:int id:int amount:int mode paidAt:ts receivedBy"),
    pk: ["package_id", "id"],
    order: "package_id, id",
  },
  appointments: {
    table: "appointments",
    cols: cols("id:int name phone age:int sex city concern doctorId:int scheduledAt:ts durationMin:int status patientId:int notes bookedBy bookedAt:ts arrivedAt:ts closedNote movedFrom:ts cancelAlertAt:ts mode purpose clinicId:int"),
    pk: ["id"],
    order: "scheduled_at, id",
  },
  queue: {
    table: "clinic_queue",
    cols: cols("id:int ref patientId:int doctorId:int reason arrivedAt:ts calledAt:ts doneAt:ts clinicId:int"),
    pk: ["id"],
    order: "arrived_at, id",
    // Only the live queue needs these; reports read older rows with SQL.
    where: "arrived_at >= now() - interval '2 days'",
  },
  treatmentSessions: {
    table: "treatment_sessions",
    cols: cols("id:int patientId:int packageId:int number:int scheduledAt:ts status consentSigned:bool notes doneAt:ts doneBy"),
    pk: ["id"],
    order: "id",
  },
  reviews: {
    table: "reviews",
    cols: cols("id:int patientId:int label dueDate:date mode status slot attendedAt:ts outcome bookedBy rebookedAs:int"),
    pk: ["id"],
    order: "id",
  },
  releases: {
    table: "progress_releases",
    cols: cols("id:int patientId:int view beforePhotoId:int afterPhotoId:int note releasedAt:ts releasedBy:int"),
    pk: ["id"],
    order: "id",
  },
  followUps: { table: "follow_ups", cols: cols("id:int patientId:int at:ts byId:int by=by_name result cause note nextAt:ts"), pk: ["id"], order: "at, id" },
  questions: {
    table: "patient_questions",
    cols: cols("id:int patientId:int topic body photos:json askedAt:ts answer nextStep answeredBy answeredById:int answeredAt:ts seenAt:ts"),
    pk: ["id"],
    order: "asked_at, id",
  },
  hairChecks: { table: "hair_checks", cols: cols("id:int patientId:int at:ts feeling note"), pk: ["id"], order: "at, id" },
  consents: { table: "consents", cols: cols("id:int patientId:int purpose grantedAt:ts revokedAt:ts recordedBy method"), pk: ["id"], order: "id" },
  exportLog: { table: "export_log", cols: cols("id:int patientId:int what purpose by=by_name at:ts=logged_at"), pk: ["id"], order: "id DESC" },
  erasureRequests: {
    table: "erasure_requests",
    cols: cols("id:int patientId:int patientName requestedAt:ts reason status closedAt:ts closedBy note"),
    pk: ["id"],
    order: "id",
  },
  breachReports: {
    table: "breach_reports",
    cols: cols("id:int title detectedAt:ts description affectedPatients:int reportedBy certInReportedAt:ts boardNotifiedAt:ts patientsNotifiedAt:ts status"),
    pk: ["id"],
    order: "id DESC",
  },
  orders: { table: "product_orders", cols: cols("id:int patientId:int items:json createdAt:ts status paidMode"), pk: ["id"], order: "id" },
  audit: {
    table: "audit_log",
    cols: cols("id:int at:ts=logged_at by=by_name action patientId:int detail"),
    pk: ["id"],
    order: "id DESC",
    limit: 300,
  },
};

/** Tables in foreign-key order: parents before children.
 * patients before users: users.patient_id FK requires the patient row first.
 * Delete order (reversed) keeps users before patients, satisfying the same FK.
 */
const ORDER: (TableName | "packagePayments")[] = [
  "clinics",
  "patients",
  "users",
  "leaves",
  "appointments",
  "queue",
  "skinReferrals",
  "intakes",
  "caseSheets",
  "gradings",
  "photos",
  "plans",
  "doseLogs",
  "packages",
  "packagePayments",
  "treatmentSessions",
  "reviews",
  "releases",
  "followUps",
  "hairChecks",
  "questions",
  "consents",
  "exportLog",
  "erasureRequests",
  "breachReports",
  "orders",
  "audit",
];

export const DEFAULT_SETTINGS: Settings = {
  clinicName: "Hair & Scalp Clinic",
  clinicAddress: "",
  clinicPhone: "",
  exportsEnabled: false,
  homePhotoIntervalDays: 30,
};

export const EMPTY_TEMPLATES: Templates = {
  diagnoses: [],
  scalpFindings: [],
  labPanels: [],
  regimens: [],
  packages: [],
  reviewWeeks: [6, 12, 24],
  expectNotes: [],
  products: [],
};

type Row = Record<string, unknown>;

function fromDb(spec: Spec, r: Row): Row {
  const o: Row = {};
  for (const c of spec.cols) {
    const v = r[c.col];
    if (v === null || v === undefined) continue;
    o[c.key] = c.type === "ts" ? (v as Date).toISOString() : v;
  }
  return o;
}

function toDb(spec: Spec, o: Row): unknown[] {
  return spec.cols.map((c) => {
    const v = o[c.key];
    if (v === undefined || v === null || (c.type !== "text" && v === "")) return null;
    if (c.type === "json") return JSON.stringify(v);
    if (c.type === "ts") {
      const d = new Date(v as string);
      if (Number.isNaN(d.getTime())) throw new Error(`Invalid time in ${spec.table}.${c.col}`);
      return d.toISOString();
    }
    return v;
  });
}

const keyOf = (spec: Spec, o: Row) => spec.pk.map((p) => String(o[spec.cols.find((c) => c.col === p)!.key])).join("|");

/**
 * Loads every table. Through the pool the queries run in parallel; inside a
 * transaction (one client) they must run one after another.
 */
async function loadAll(c: Queryable, parallel: boolean): Promise<Store> {
  const out: Row = {};
  const sqls = ORDER.map((name) => {
    const sp = SPECS[name];
    return `SELECT ${sp.cols.map((c) => c.col).join(", ")} FROM ${sp.table}${sp.where ? ` WHERE ${sp.where}` : ""} ORDER BY ${sp.order}${sp.limit ? ` LIMIT ${sp.limit}` : ""}`;
  });
  const extraSql = ["SELECT name, value FROM app_counter", "SELECT key, value FROM app_config"];
  const all = [...sqls, ...extraSql];
  const results: { rows: Row[] }[] = [];
  if (parallel) results.push(...(await Promise.all(all.map((x) => c.query(x)))));
  else for (const x of all) results.push(await c.query(x));
  ORDER.forEach((name, i) => (out[name] = results[i].rows.map((r) => fromDb(SPECS[name], r))));
  const [counters, config] = results.slice(ORDER.length);

  // Payments belong to their package in the app model.
  const pays = out.packagePayments as Row[];
  for (const pkg of out.packages as Row[]) {
    pkg.payments = pays.filter((p) => p.packageId === pkg.id).map(({ packageId: _drop, ...p }) => p);
  }
  delete out.packagePayments;

  const seq: Record<string, number> = {};
  for (const r of counters.rows) seq[String(r.name)] = Number(r.value);
  const cfg = new Map(config.rows.map((r) => [r.key as string, r.value]));
  return {
    ...(out as unknown as Omit<Store, "seq" | "templates" | "settings">),
    seq,
    templates: { ...EMPTY_TEMPLATES, ...(cfg.get("templates") ?? {}) },
    settings: { ...DEFAULT_SETTINGS, ...(cfg.get("settings") ?? {}) },
  };
}

function flatten(s: Store): Record<string, Row[]> {
  const t: Record<string, Row[]> = {};
  for (const name of ORDER) {
    if (name === "packagePayments") continue;
    t[name] = (s as unknown as Record<string, Row[]>)[name];
  }
  t.packages = s.packages.map(({ payments: _p, ...p }) => p as unknown as Row);
  t.packagePayments = s.packages.flatMap((p) => p.payments.map((x) => ({ ...x, packageId: p.id }) as unknown as Row));
  return t;
}

/**
 * The records this person may see, for this request. Treat as read-only.
 * Doctors and staff get their own clinics; with several, only the one chosen
 * at the top of the page. `settings` carries the name and phone of the clinic
 * in view, or of the patient's own clinic in the patient app.
 */
export const db = cache(async (): Promise<Store> => {
  const [all, user, picked] = await Promise.all([loadAll(pool(), true), getCurrentUser(), pickedClinic()]);
  if (!user || user.role === "patient") {
    const own = all.patients.find((p) => p.id === user?.patientId);
    return { ...all, all, settings: { ...all.settings, ...clinicDetails(clinicById(all, own?.clinicId ?? 1)) } };
  }
  const mine = clinicsOf(all, user);
  const view = mine.filter((c) => c.id === picked);
  const s = onlyClinics(all, (view.length ? view : mine).map((c) => c.id));
  return { ...s, settings: { ...all.settings, ...clinicDetails(s.clinics[0] ?? clinicById(all, 1)) } };
});

export type SqlStep = (sql: string, params?: unknown[]) => void;

/**
 * Change the store and save it in one transaction. `fn` receives a fresh,
 * mutable snapshot; `sql` queues extra statements (run after the row
 * changes, in the same transaction) for data the snapshot does not hold.
 * Doctors and staff can only reach records of the clinics they work at: other
 * rows are not in their snapshot, so they are neither changed nor deleted.
 */
export async function tx<T>(fn: (s: Store, sql: SqlStep) => T): Promise<T> {
  const user = await getCurrentUser();
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('hair_scalp_write'))");
    const all = await loadAll(client, false);
    const team = user && user.role !== "patient";
    const s = team ? onlyClinics(all, clinicsOf(all, user).map((c) => c.id)) : { ...all, all };
    const before = structuredClone(flatten(s));
    const beforeSeq = { ...s.seq };
    const beforeCfg = JSON.stringify([s.templates, s.settings]);
    const extra: [string, unknown[]][] = [];
    const result = fn(s, (sql, params = []) => extra.push([sql, params]));
    if (team) {
      const had = new Map(Object.entries(before).map(([k, rows]) => [k, new Set(rows.map((r) => r.id))]));
      checkClinics(s, (list, row) => !had.get(list)?.has(row.id));
    }
    const after = flatten(s);

    // Deletes run children first, inserts and updates parents first.
    const deletes: [Spec, Row][] = [];
    for (const name of ORDER) {
      const sp = SPECS[name];
      const old = new Map(before[name].map((r) => [keyOf(sp, r), r]));
      const now = new Map(after[name].map((r) => [keyOf(sp, r), r]));
      for (const [k, r] of now) {
        const vals = toDb(sp, r);
        const o = old.get(k);
        if (!o) {
          await client.query(
            `INSERT INTO ${sp.table} (${sp.cols.map((c) => c.col).join(", ")}) VALUES (${vals.map((_, i) => `$${i + 1}`).join(", ")})`,
            vals
          );
        } else if (JSON.stringify(toDb(sp, o)) !== JSON.stringify(vals)) {
          const set = sp.cols.filter((c) => !sp.pk.includes(c.col));
          const where = sp.pk.map((p, i) => `${p} = $${set.length + i + 1}`).join(" AND ");
          await client.query(
            `UPDATE ${sp.table} SET ${set.map((c, i) => `${c.col} = $${i + 1}`).join(", ")} WHERE ${where}`,
            [...set.map((c) => vals[sp.cols.indexOf(c)]), ...sp.pk.map((p) => vals[sp.cols.findIndex((c) => c.col === p)])]
          );
        }
      }
      for (const [k, r] of old) if (!now.has(k)) deletes.push([sp, r]);
    }
    for (const [sp, r] of deletes.reverse()) {
      const vals = toDb(sp, r);
      await client.query(
        `DELETE FROM ${sp.table} WHERE ${sp.pk.map((p, i) => `${p} = $${i + 1}`).join(" AND ")}`,
        sp.pk.map((p) => vals[sp.cols.findIndex((c) => c.col === p)])
      );
    }

    for (const [name, value] of Object.entries(s.seq)) {
      if (beforeSeq[name] === value) continue;
      await client.query(
        "INSERT INTO app_counter (name, value) VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value",
        [name, value]
      );
    }
    if (JSON.stringify([s.templates, s.settings]) !== beforeCfg) {
      for (const [key, value] of [["templates", s.templates], ["settings", s.settings]] as const) {
        await client.query(
          "INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
          [key, JSON.stringify(value)]
        );
      }
    }
    for (const [sql, params] of extra) await client.query(sql, params);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Next id for a table. */
export function nextId(s: Store, table: string): number {
  const n = (s.seq[table] ?? 0) + 1;
  s.seq[table] = n;
  return n;
}

export function audit(s: Store, entry: Omit<AuditEntry, "id" | "at">) {
  s.audit.unshift({ id: nextId(s, "audit"), at: new Date().toISOString(), ...entry });
}
