// Daily backup of Hair & Scalp. Started by the Windows scheduled task
// "RF Health Hair & Scalp - Daily backup" (see README > Backups).
//
//   node --env-file=.env scripts/backup.mjs
//
// Writes to BACKUP_DIR (default C:\HairScalpBackups):
//   photos\                     mirror of the photo folder (UPLOAD_DIR). A
//                               mirror, so photos removed by an erasure
//                               request leave the backup too.
//   database\hair_scalp_YYYY-MM-DD.dump
//                               pg_dump of the Hair & Scalp schema (custom
//                               format; restore with pg_restore). Last 14 kept.
//   backup.log                  one line per run.
// Exit code 0 when both parts succeed.
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { dbConfig } from "./db-config.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEST = process.env.BACKUP_DIR || "C:\\HairScalpBackups";
const UPLOADS = process.env.UPLOAD_DIR || join(ROOT, "data", "uploads");
const PG_DUMP = process.env.PG_DUMP || "C:\\Program Files\\PostgreSQL\\17\\bin\\pg_dump.exe";
const KEEP = Number(process.env.BACKUP_KEEP_DAYS || 14);

mkdirSync(join(DEST, "photos"), { recursive: true });
mkdirSync(join(DEST, "database"), { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
const note = (line) => {
  const l = `[${new Date().toISOString()}] ${line}`;
  console.log(l);
  appendFileSync(join(DEST, "backup.log"), l + "\n");
};

function run(cmd, args, env) {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(cmd, args, { env: { ...process.env, ...env }, windowsHide: true });
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("exit", (code) => resolve({ code: code ?? 1, output }));
    child.on("error", (e) => resolve({ code: 1, output: e.message }));
  });
}

let ok = true;

// 1. Photos: mirror of Supabase Storage when it is configured, else of UPLOAD_DIR.
const SB_URL = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const SB_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
const BUCKET = (process.env.PHOTO_BUCKET ?? "hair-scalp-photos").trim();
const PHOTO_DIR = join(DEST, "photos");
if (SB_URL && SB_KEY) {
  try {
    // New secret keys (sb_secret_...) go in apikey only; legacy JWT keys also as Bearer.
    const auth = SB_KEY.startsWith("sb_") ? { apikey: SB_KEY } : { Authorization: `Bearer ${SB_KEY}`, apikey: SB_KEY };
    const remote = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await fetch(`${SB_URL}/storage/v1/object/list/${BUCKET}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: "", limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
      });
      if (!res.ok) throw new Error(`list failed (${res.status})`);
      const page = (await res.json()).filter((o) => o.id && /^[\w.-]+\.jpg$/.test(o.name)).map((o) => o.name);
      remote.push(...page);
      if (page.length < 1000) break;
    }
    const have = new Set(readdirSync(PHOTO_DIR));
    let added = 0;
    for (const name of remote) {
      if (have.has(name)) continue; // photo files never change once saved
      const res = await fetch(`${SB_URL}/storage/v1/object/authenticated/${BUCKET}/${name}`, { headers: auth });
      if (!res.ok) throw new Error(`download of ${name} failed (${res.status})`);
      writeFileSync(join(PHOTO_DIR, name), Buffer.from(await res.arrayBuffer()));
      added++;
    }
    const keep = new Set(remote);
    let removed = 0;
    for (const name of have) if (!keep.has(name)) { rmSync(join(PHOTO_DIR, name), { force: true }); removed++; }
    note(`photos: ok, Supabase Storage "${BUCKET}" -> ${remote.length} file(s) in the backup (${added} new, ${removed} removed)`);
  } catch (e) {
    ok = false;
    note(`photos: FAILED (Supabase Storage) ${e.message}`);
  }
} else {
  // robocopy /MIR. Exit codes below 8 mean success.
  if (!existsSync(UPLOADS)) mkdirSync(UPLOADS, { recursive: true });
  const photos = await run("robocopy", [UPLOADS, PHOTO_DIR, "/MIR", "/R:2", "/W:5", "/NP", "/NFL", "/NDL", "/NJH", "/NJS"]);
  const files = readdirSync(PHOTO_DIR).length;
  if (photos.code < 8) note(`photos: ok, ${files} file(s) in the backup`);
  else { ok = false; note(`photos: FAILED (robocopy exit ${photos.code}) ${photos.output.trim().slice(0, 300)}`); }
}

// 2. Database: pg_dump of the Hair & Scalp schema only.
try {
  const cfg = dbConfig();
  const u = new URL(cfg.connectionString);
  const file = join(DEST, "database", `hair_scalp_${stamp}.dump`);
  const env = {
    PGHOST: u.hostname,
    PGPORT: u.port || "5432",
    PGUSER: decodeURIComponent(u.username),
    PGPASSWORD: decodeURIComponent(u.password),
    PGDATABASE: decodeURIComponent(u.pathname.replace(/^\//, "")),
    PGSSLMODE: cfg.ssl ? "require" : "prefer",
    PGCONNECT_TIMEOUT: "20",
  };
  const db = await run(PG_DUMP, ["--format=custom", "--no-owner", "--no-privileges", `--schema=${cfg.schema}`, `--file=${file}`], env);
  if (db.code === 0 && existsSync(file)) {
    note(`database: ok, ${cfg.target} schema "${cfg.schema}" -> ${file} (${Math.round(statSync(file).size / 1024)} KB)`);
    const dumps = readdirSync(join(DEST, "database")).filter((f) => /^hair_scalp_\d{4}-\d{2}-\d{2}\.dump$/.test(f)).sort();
    for (const old of dumps.slice(0, -KEEP)) rmSync(join(DEST, "database", old), { force: true });
  } else {
    ok = false;
    note(`database: FAILED (pg_dump exit ${db.code}) ${db.output.trim().replace(/postgres(ql)?:\/\/\S+/g, "<url>").slice(0, 400)}`);
  }
} catch (e) {
  ok = false;
  note(`database: FAILED ${e.message}`);
}

note(ok ? "backup finished" : "backup finished WITH ERRORS");
process.exit(ok ? 0 : 1);
