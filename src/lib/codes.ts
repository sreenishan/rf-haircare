import "server-only";
import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { q } from "./pg";
import { hmac, safeEqualHex } from "./password";
import { secureCookies } from "./auth";
import { sendCode } from "./email";

/**
 * One-time codes sent by email (clinic sign-in, password reset, registration
 * check) and the short signed cookies that carry a flow from one step to the
 * next. Codes are stored only as an HMAC keyed with APP_SECRET.
 */

export const EMAIL_CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;

export type CodePurpose = "signin" | "reset" | "register";

export const normEmail = (v: string) => v.trim().toLowerCase();
export const validEmail = (e: string) => e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(e);
export const validMobile = (m: string) => /^[6-9]\d{9}$/.test(m);
export const cleanMobile = (v: string) => v.replace(/\D/g, "").slice(-10);

/* ---------- Signed short-lived cookie values ---------- */

export function signValue(value: string, minutes: number) {
  const v = Buffer.from(value).toString("base64url");
  const exp = Date.now() + minutes * 60_000;
  return `${v}.${exp}.${hmac(`${v}|${exp}`)}`;
}

export function readSignedValue(raw: string | undefined): string | null {
  if (!raw) return null;
  const [v, exp, mac] = raw.split(".");
  if (!v || !exp || !mac || Number(exp) < Date.now()) return null;
  if (!safeEqualHex(mac, hmac(`${v}|${exp}`))) return null;
  return Buffer.from(v, "base64url").toString();
}

export async function setFlowCookie(name: string, value: string, minutes: number, path: string) {
  (await cookies()).set(name, signValue(value, minutes), { path, httpOnly: true, sameSite: "lax", maxAge: minutes * 60, secure: secureCookies() });
}

export async function readFlowCookie(name: string): Promise<string | null> {
  return readSignedValue((await cookies()).get(name)?.value);
}

export async function clearFlowCookie(name: string, path: string) {
  (await cookies()).set(name, "", { path, maxAge: 0 });
}

/* ---------- Email codes ---------- */

const codeHash = (email: string, purpose: CodePurpose, code: string) => hmac(`email|${purpose}|${email}|${code}`);

/** One code a minute and five an hour per address and purpose. */
export async function codeRateProblem(email: string, purpose: CodePurpose): Promise<string | null> {
  const [r] = await q<{ last_minute: number; last_hour: number }>(
    `SELECT count(*) FILTER (WHERE created_at > now() - interval '60 seconds')::int AS last_minute,
            count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS last_hour
       FROM email_codes WHERE email = $1 AND purpose = $2`,
    [email, purpose]
  );
  if (r.last_minute > 0) return "A code was just sent. Wait a minute before asking for another.";
  if (r.last_hour >= 5) return "Too many codes requested. Try again in an hour.";
  return null;
}

/**
 * Sends a code when `send` is true. When it is false (no account with that
 * address) only a placeholder row is written, so the rate limit and the
 * response are the same either way and the form can't be used to find out
 * who has an account.
 */
export async function issueEmailCode(email: string, purpose: CodePurpose, send: boolean): Promise<boolean> {
  if (!send) {
    await q("INSERT INTO email_codes (email, purpose, code_hash, expires_at, consumed_at) VALUES ($1, $2, 'none', now(), now())", [email, purpose]);
    return true;
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await q(
    `INSERT INTO email_codes (email, purpose, code_hash, expires_at) VALUES ($1, $2, $3, now() + interval '${EMAIL_CODE_MINUTES} minutes')`,
    [email, purpose, codeHash(email, purpose, code)]
  );
  return sendCode(email, purpose, code, EMAIL_CODE_MINUTES);
}

export type CodeCheck = { ok: true } | { ok: false; expired: boolean; message: string };

/** Checks the latest unused code; on success it is used up. */
export async function checkEmailCode(email: string, purpose: CodePurpose, input: string): Promise<CodeCheck> {
  const code = input.replace(/\D/g, "");
  if (code.length !== 6) return { ok: false, expired: false, message: "Enter the 6-digit code from the email." };
  const [row] = await q<{ id: number; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM email_codes
      WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`,
    [email, purpose]
  );
  if (!row || row.attempts >= MAX_ATTEMPTS) return { ok: false, expired: true, message: "That code has expired. Ask for a new one." };
  if (!safeEqualHex(row.code_hash, codeHash(email, purpose, code))) {
    await q("UPDATE email_codes SET attempts = attempts + 1 WHERE id = $1", [row.id]);
    const last = row.attempts + 1 >= MAX_ATTEMPTS;
    return { ok: false, expired: last, message: last ? "Too many wrong codes. Ask for a new one." : "That code is not correct." };
  }
  await q("UPDATE email_codes SET consumed_at = now() WHERE id = $1", [row.id]);
  return { ok: true };
}
