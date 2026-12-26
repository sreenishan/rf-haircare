import "server-only";
import { randomInt } from "node:crypto";
import { q } from "./pg";
import { hmac, safeEqualHex } from "./password";

/**
 * The clinic code: a secret the owner gives to doctors and staff. Typing it on
 * /register is what lets them make an account, so treat it like a password.
 * Each clinic has its own, so a new person lands at the right one.
 * Kept readable because the owner has to see it, and never put in the log.
 */

const keyOf = (clinicId: number) => (clinicId === 1 ? "clinic_code" : `clinic_code:${clinicId}`);
/** No 0, O, 1, I or L: those are easy to mix up when read aloud. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const make = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
const read = async (clinicId: number) => (await q<{ value: string }>("SELECT value FROM app_config WHERE key = $1", [keyOf(clinicId)]))[0]?.value;

/** The code as shown to the owner, e.g. KM4T-9XWP. Made the first time it is needed. */
export async function clinicCode(clinicId: number): Promise<string> {
  let code = await read(clinicId);
  if (!code) {
    await q("INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO NOTHING", [keyOf(clinicId), JSON.stringify(make())]);
    code = (await read(clinicId))!;
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** The clinic this code belongs to. */
export async function clinicForCode(input: string): Promise<number | undefined> {
  const typed = hmac(`clinic|${clean(input)}`);
  const rows = await q<{ key: string; value: string }>("SELECT key, value FROM app_config WHERE key = 'clinic_code' OR key LIKE 'clinic\\_code:%'");
  const hit = rows.filter((r) => safeEqualHex(hmac(`clinic|${r.value}`), typed))[0];
  return hit && (Number(hit.key.split(":")[1]) || 1);
}

/** SQL for a new code. Sign-ups that used the old one but did not finish are dropped. */
export function newClinicCode(sql: (text: string, params?: unknown[]) => void, clinicId: number) {
  sql("INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [keyOf(clinicId), JSON.stringify(make())]);
  sql("DELETE FROM access_requests WHERE status = 'unverified'");
}
