// Keeps Hair & Scalp running. Started by the Windows scheduled task
// "RF Health Hair & Scalp - Server" (see README > Running on this PC).
//
//   node scripts/serve.mjs
//
// 1. Applies pending database migrations (same as `npm start`).
// 2. Starts the production server on PORT (default 3100).
// 3. If the server stops, starts it again (waiting longer after repeated
//    failures), and writes everything to logs/server-YYYY-MM-DD.log
//    (kept for 14 days).
// If something is already listening on the port, it waits instead of
// starting a second copy.
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 3100);
const LOGS = join(ROOT, "logs");
mkdirSync(LOGS, { recursive: true });
process.chdir(ROOT);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const day = () => new Date().toISOString().slice(0, 10);
let logDay = "";
let log;
function out(line) {
  if (day() !== logDay) {
    log?.end();
    logDay = day();
    log = createWriteStream(join(LOGS, `server-${logDay}.log`), { flags: "a" });
    for (const f of readdirSync(LOGS).filter((f) => /^server-\d{4}-\d{2}-\d{2}\.log$/.test(f)).sort().slice(0, -14)) rmSync(join(LOGS, f), { force: true });
  }
  log.write(`[${new Date().toISOString()}] ${line}\n`);
}

function portInUse() {
  return new Promise((resolve) => {
    const s = createConnection({ port: PORT, host: "127.0.0.1" });
    s.once("connect", () => { s.destroy(); resolve(true); });
    s.once("error", () => resolve(false));
  });
}

function run(args, label) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, NODE_ENV: "production" }, windowsHide: true });
    const pipe = (stream) => stream.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => out(`${label}: ${l}`)));
    pipe(child.stdout);
    pipe(child.stderr);
    child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
    child.on("error", (e) => { out(`${label}: could not start: ${e.message}`); resolve(1); });
  });
}

out(`supervisor started (pid ${process.pid}, port ${PORT})`);
let failures = 0;
for (;;) {
  if (await portInUse()) {
    out(`port ${PORT} is already in use; another copy is running. Checking again in 60 s.`);
    await sleep(60_000);
    continue;
  }
  const migrated = await run(["--env-file=.env", "scripts/migrate.mjs"], "migrate");
  if (migrated !== 0) {
    failures++;
    const wait = Math.min(300, 15 * failures);
    out(`migrations failed (exit ${migrated}); retrying in ${wait} s`);
    await sleep(wait * 1000);
    continue;
  }
  const started = Date.now();
  out("starting the app");
  const code = await run([join("node_modules", "next", "dist", "bin", "next"), "start", "-p", String(PORT)], "app");
  // A run that lasted 10 minutes or more counts as healthy: reset the back-off.
  failures = Date.now() - started > 600_000 ? 1 : failures + 1;
  const wait = Math.min(300, 5 * failures);
  out(`the app stopped (exit ${code}); restarting in ${wait} s`);
  await sleep(wait * 1000);
}
