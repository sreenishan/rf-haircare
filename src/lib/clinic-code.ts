import "server-only";
import { randomInt } from "node:crypto";
import { q } from "./pg";
import { hmac, safeEqualHex } from "./password";

/**
 * The clinic code: a secret the owner gives to doctors and staff. Typing it on
 * /register is what lets them make an account, so treat it like a password.
 * Kept readable because the owner has to see it, and never put in the log.
 */

const KEY = "clinic_code";
/** No 0, O, 1, I or L: those are easy to mix up when read aloud. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const make = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
const clean = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");
const read = async () => (await q<{ value: string }>("SELECT value FROM app_config WHERE key = $1", [KEY]))[0]?.value;

/** The code as shown to the owner, e.g. KM4T-9XWP. Made the first time it is needed. */
export async function clinicCode(): Promise<string> {
  let code = await read();
  if (!code) {
    await q("INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO NOTHING", [KEY, JSON.stringify(make())]);
    code = (await read())!;
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export async function clinicCodeOk(input: string): Promise<boolean> {
  const code = await read();
  return Boolean(code) && safeEqualHex(hmac(`clinic|${code}`), hmac(`clinic|${clean(input)}`));
}

/** SQL for a new code. Sign-ups that used the old one but did not finish are dropped. */
export function newClinicCode(sql: (text: string, params?: unknown[]) => void) {
  sql("INSERT INTO app_config (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [KEY, JSON.stringify(make())]);
  sql("DELETE FROM access_requests WHERE status = 'unverified'");
}
