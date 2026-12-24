"use server";

import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { q } from "@/lib/pg";
import { audit, tx } from "@/lib/store";
import { endAllSessions, endSession, getCurrentUser, secureCookies, startSession } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { flash } from "@/lib/flash";
import { hashPassword, hmac, passwordProblem, safeEqualHex, verifyPassword } from "@/lib/password";
import { sendOtp, smsProvider } from "@/lib/sms";
import { emailProvider } from "@/lib/email";
import {
  checkEmailCode,
  clearFlowCookie,
  codeRateProblem,
  EMAIL_CODE_MINUTES,
  issueEmailCode,
  normEmail,
  readFlowCookie,
  setFlowCookie,
  validEmail,
} from "@/lib/codes";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { Role } from "@/lib/types";

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const OTP_MINUTES = 5;
const OTP_ATTEMPTS = 5;
const OTP_COOKIE = "hs_otp";
const OTP_OK_COOKIE = "hs_otp_ok";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

/* ---------- Clinic users: username and password ---------- */

type LoginRow = {
  id: number;
  role: Role;
  name: string;
  active: boolean;
  password_hash: string | null;
  failed_logins: number;
  locked_until: Date | null;
  must_change_password: boolean;
};

function lockedMessage(until: Date) {
  const mins = Math.ceil((until.getTime() - Date.now()) / 60_000);
  return `Too many wrong attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}, or reset your password.`;
}

/** Username or email, and password. */
export async function signIn(fd: FormData) {
  const login = str(fd, "username").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const remember = fd.get("remember") === "on";
  const back = "/login";
  if (!login || !password) fail(back, "Enter your username or email and your password.");
  const [u] = await q<LoginRow>(
    "SELECT id, role, name, active, password_hash, failed_logins, locked_until, must_change_password FROM users WHERE (username = $1 OR email = $1)",
    [login]
  );
  if (u?.locked_until && u.locked_until > new Date()) fail(back, lockedMessage(u.locked_until));
  // Someone who did not finish signing up gets told so, but only
  // after giving the right password.
  const [request] = u
    ? []
    : await q<{ status: string; password_hash: string | null }>(
        "SELECT status, password_hash FROM access_requests WHERE (username = $1 OR email = $1) AND status IN ('unverified', 'pending') ORDER BY created_at DESC LIMIT 1",
        [login]
      );
  const ok = await verifyPassword(password, u ? u.password_hash : request?.password_hash);
  if (!u && request && ok) {
    fail(back, request.status === "pending"
      ? "Your account isn't finished. Sign up again with the clinic code from the clinic owner."
      : "Confirm your email to finish creating your account. Sign up again to get a new code.");
  }
  if (!u || !ok || !u.active) {
    if (u && !ok) {
      const failed = u.failed_logins + 1;
      await q(
        failed >= MAX_FAILED
          ? `UPDATE users SET failed_logins = 0, locked_until = now() + interval '${LOCK_MINUTES} minutes' WHERE id = $1`
          : "UPDATE users SET failed_logins = failed_logins + 1 WHERE id = $1",
        [u.id]
      );
    }
    fail(back, "Username, email or password is incorrect.");
  }
  await q("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [u.id]);
  await startSession(u.id, u.role, remember);
  await tx((s) => audit(s, { by: u.name, action: "Signed in", detail: remember ? "Password, remembered for 7 days" : "Password" }));
  redirect(u.must_change_password ? "/account?first=1" : landingFor(u.role));
}

/* ---------- Clinic users: email code sign-in and password reset ---------- */

const EMAIL_SIGNIN_COOKIE = "hs_email_signin";
const RESET_COOKIE = "hs_reset";

type EmailUser = { id: number; name: string; role: Role; username: string; locked_until: Date | null; must_change_password: boolean };

async function clinicUserByEmail(email: string) {
  const [u] = await q<EmailUser>(
    "SELECT id, name, role, username, locked_until, must_change_password FROM users WHERE email = $1 AND role <> 'patient' AND active",
    [email]
  );
  return u ?? null;
}

async function sendClinicCode(fd: FormData, purpose: "signin" | "reset", back: string, cookie: string) {
  if (!emailProvider()) fail(back, "Email codes are not set up on this server. Ask the clinic owner.");
  const email = normEmail(str(fd, "email"));
  if (!validEmail(email)) fail(back, "Enter your email address.");
  const wait = await codeRateProblem(email, purpose);
  if (wait) fail(back, wait);
  const user = await clinicUserByEmail(email);
  if (!(await issueEmailCode(email, purpose, Boolean(user)))) fail(back, "We couldn't send the email just now. Try again in a few minutes.");
  await setFlowCookie(cookie, `${purpose}|${email}|${fd.get("remember") === "on" ? 1 : 0}`, EMAIL_CODE_MINUTES, "/login");
}

async function readClinicFlow(cookie: string, purpose: string) {
  const v = await readFlowCookie(cookie);
  const [p, email, remember] = (v ?? "").split("|");
  return p === purpose && email ? { email, remember: remember === "1" } : null;
}

export async function requestEmailCode(fd: FormData) {
  await sendClinicCode(fd, "signin", "/login?tab=email", EMAIL_SIGNIN_COOKIE);
  redirect("/login?tab=email&step=code");
}

export async function verifyEmailCode(fd: FormData) {
  const flow = await readClinicFlow(EMAIL_SIGNIN_COOKIE, "signin");
  if (!flow) fail("/login?tab=email", "That code has expired. Ask for a new one.");
  const check = await checkEmailCode(flow.email, "signin", str(fd, "code"));
  if (!check.ok) fail(check.expired ? "/login?tab=email" : "/login?tab=email&step=code", check.message);
  await clearFlowCookie(EMAIL_SIGNIN_COOKIE, "/login");
  const u = await clinicUserByEmail(flow.email);
  if (!u) fail("/login?tab=email", "This account can't sign in. Ask the clinic owner.");
  if (u.locked_until && u.locked_until > new Date()) fail("/login?tab=email", lockedMessage(u.locked_until));
  await startSession(u.id, u.role, flow.remember);
  await tx((s) => audit(s, { by: u.name, action: "Signed in", detail: "Email code" }));
  redirect(u.must_change_password ? "/account?first=1" : landingFor(u.role));
}

export async function requestPasswordReset(fd: FormData) {
  await sendClinicCode(fd, "reset", "/login/forgot", RESET_COOKIE);
  redirect("/login/forgot?step=code");
}

export async function completePasswordReset(fd: FormData) {
  const back = "/login/forgot?step=code";
  const flow = await readClinicFlow(RESET_COOKIE, "reset");
  if (!flow) fail("/login/forgot", "That code has expired. Ask for a new one.");
  const u = await clinicUserByEmail(flow.email);
  const password = String(fd.get("password") ?? "");
  // Check the new password first so a typo doesn't use up the code.
  const problem = passwordProblem(password, u?.username);
  if (problem) fail(back, problem);
  if (password !== String(fd.get("confirm") ?? "")) fail(back, "The two passwords don't match.");
  const check = await checkEmailCode(flow.email, "reset", str(fd, "code"));
  if (!check.ok) fail(check.expired ? "/login/forgot" : back, check.message);
  await clearFlowCookie(RESET_COOKIE, "/login");
  if (!u) fail("/login/forgot", "This account can't sign in. Ask the clinic owner.");
  await q(
    "UPDATE users SET password_hash = $1, must_change_password = false, failed_logins = 0, locked_until = NULL WHERE id = $2",
    [await hashPassword(password), u.id]
  );
  await endAllSessions(u.id);
  await tx((s) => audit(s, { by: u.name, action: "Password reset by email", detail: "Signed out everywhere" }));
  await startSession(u.id, u.role);
  await flash("Password changed. You've been signed out on other devices.");
  redirect(landingFor(u.role));
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

export async function changePassword(fd: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role === "patient") redirect("/login");
  const first = user.mustChangePassword;
  const back = first ? "/account?first=1" : "/account";
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  const [row] = await q<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = $1", [user.id]);
  if (!(await verifyPassword(current, row?.password_hash))) fail(back, "Your current password is not correct.");
  const problem = passwordProblem(next, user.username);
  if (problem) fail(back, problem);
  if (next !== confirm) fail(back, "The two new passwords don't match.");
  if (next === current) fail(back, "Choose a password different from the current one.");
  await q("UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2", [await hashPassword(next), user.id]);
  await endAllSessions(user.id, true);
  await tx((s) => audit(s, { by: user.name, action: "Password changed", detail: "Other sessions signed out" }));
  await flash("Password changed. You've been signed out on other devices.");
  redirect(first ? landingFor(user.role) : "/account");
}

const USERNAME_CHANGE_LIMIT = 2;

/** Validates a username: 3-30 chars, letters/digits/dots/underscores/hyphens. */
function usernameProblem(value: string): string | null {
  if (!value) return "Enter a username.";
  if (value.length < 3) return "Username must be at least 3 characters.";
  if (value.length > 30) return "Username must be 30 characters or fewer.";
  if (!/^[a-z0-9._-]+$/.test(value)) return "Username may only contain letters, numbers, dots, underscores and hyphens.";
  return null;
}

export async function updateName(fd: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role === "patient") redirect("/login");
  const name = str(fd, "name").trim().slice(0, 80);
  if (!name) fail("/account", "Enter your name.");
  await q("UPDATE users SET name = $1 WHERE id = $2", [name, user.id]);
  await tx((s) => audit(s, { by: name, action: "Name updated", detail: `Was: ${user.name}` }));
  await flash("Name updated.");
  redirect("/account");
}

export async function updateUsername(fd: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role === "patient") redirect("/login");
  const back = "/account";
  const newUsername = str(fd, "username").toLowerCase().trim();
  const problem = usernameProblem(newUsername);
  if (problem) fail(back, problem);
  if (newUsername === user.username) { await flash("No change — that is already your username."); redirect(back); }
  const [row] = await q<{ username_changes: number }>("SELECT username_changes FROM users WHERE id = $1", [user.id]);
  const changes = row?.username_changes ?? 0;
  if (changes >= USERNAME_CHANGE_LIMIT) fail(back, `Username can only be changed ${USERNAME_CHANGE_LIMIT} times.`);
  const [conflict] = await q("SELECT 1 FROM users WHERE username = $1 AND id <> $2", [newUsername, user.id]);
  if (conflict) fail(back, "That username is already taken. Try a different one.");
  await q(
    "UPDATE users SET username = $1, username_changes = username_changes + 1 WHERE id = $2",
    [newUsername, user.id]
  );
  await tx((s) => audit(s, { by: newUsername, action: "Username updated", detail: `Was: ${user.username} · Changes used: ${changes + 1}/${USERNAME_CHANGE_LIMIT}` }));
  await flash(`Username changed to ${newUsername}. ${USERNAME_CHANGE_LIMIT - changes - 1} change${USERNAME_CHANGE_LIMIT - changes - 1 === 1 ? "" : "s"} remaining.`);
  redirect(back);
}

/* ---------- Patients: mobile number and SMS code ---------- */

function signed(value: string, minutes: number) {
  const exp = Date.now() + minutes * 60_000;
  return `${value}.${exp}.${hmac(`${value}|${exp}`)}`;
}

function readSigned(raw: string | undefined): string | null {
  if (!raw) return null;
  const [value, exp, mac] = raw.split(".");
  if (!value || !exp || !mac || Number(exp) < Date.now()) return null;
  return safeEqualHex(mac, hmac(`${value}|${exp}`)) ? value : null;
}

async function setShortCookie(name: string, value: string, minutes: number) {
  (await cookies()).set(name, value, { path: "/login", httpOnly: true, sameSite: "lax", maxAge: minutes * 60, secure: secureCookies() });
}

/** Patients who may sign in with this number: app already activated at the clinic. */
async function patientsForPhone(phone: string) {
  return q<{ id: number; name: string; user_id: number | null }>(
    `SELECT p.id, p.name, u.id AS user_id FROM patients p
       LEFT JOIN users u ON u.patient_id = p.id AND u.active
      WHERE p.phone = $1 AND p.status <> 'erased' AND p.app_activated_at IS NOT NULL
      ORDER BY p.id`,
    [phone]
  );
}

export async function requestOtp(fd: FormData) {
  const back = "/login?tab=patient";
  if (!smsProvider()) fail(back, "Sign-in by SMS is not available. Ask the clinic to show you a new app QR code.");
  const phone = str(fd, "phone").replace(/\D/g, "").slice(-10);
  if (!/^[6-9]\d{9}$/.test(phone)) fail(back, "Enter your 10-digit mobile number.");
  const [recent] = await q<{ last_minute: number; last_hour: number }>(
    `SELECT count(*) FILTER (WHERE created_at > now() - interval '60 seconds')::int AS last_minute,
            count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS last_hour
       FROM otp_codes WHERE phone = $1`,
    [phone]
  );
  if (recent.last_minute > 0) fail(back, "A code was just sent. Wait a minute before asking for another.");
  if (recent.last_hour >= 5) fail(back, "Too many codes requested. Try again in an hour.");
  // The same answer whether or not the number is registered, so the form
  // cannot be used to find out who is a patient.
  if ((await patientsForPhone(phone)).length) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await q(`INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1, $2, now() + interval '${OTP_MINUTES} minutes')`, [phone, hmac(`otp|${phone}|${code}`)]);
    if (!(await sendOtp(phone, code))) fail(back, "We couldn't send the SMS just now. Try again in a few minutes.");
  } else {
    await q(`INSERT INTO otp_codes (phone, code_hash, expires_at, consumed_at) VALUES ($1, 'none', now(), now())`, [phone]);
  }
  await setShortCookie(OTP_COOKIE, signed(phone, OTP_MINUTES), OTP_MINUTES);
  redirect("/login?tab=patient&step=code");
}

export async function verifyOtp(fd: FormData) {
  const back = "/login?tab=patient&step=code";
  const phone = readSigned((await cookies()).get(OTP_COOKIE)?.value);
  if (!phone) fail("/login?tab=patient", "That code has expired. Ask for a new one.");
  const code = str(fd, "code").replace(/\D/g, "");
  if (code.length !== 6) fail(back, "Enter the 6-digit code from the SMS.");
  const [otp] = await q<{ id: number; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM otp_codes
      WHERE phone = $1 AND consumed_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`,
    [phone]
  );
  if (!otp || otp.attempts >= OTP_ATTEMPTS) fail("/login?tab=patient", "That code has expired. Ask for a new one.");
  if (!safeEqualHex(otp.code_hash, hmac(`otp|${phone}|${code}`))) {
    await q("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1", [otp.id]);
    fail(back, otp.attempts + 1 >= OTP_ATTEMPTS ? "Too many wrong codes. Ask for a new one." : "That code is not correct.");
  }
  await q("UPDATE otp_codes SET consumed_at = now() WHERE id = $1", [otp.id]);
  (await cookies()).delete(OTP_COOKIE);
  const list = (await patientsForPhone(phone)).filter((p) => p.user_id);
  if (!list.length) fail("/login?tab=patient", "Your app access has been closed. Ask the clinic for a new QR code.");
  if (list.length === 1) {
    await startSession(list[0].user_id!, "patient");
    redirect("/app");
  }
  // Family members can share one number: choose who is signing in.
  await setShortCookie(OTP_OK_COOKIE, signed(phone, 5), 5);
  redirect("/login?tab=patient&step=choose");
}

export async function choosePatient(fd: FormData) {
  const phone = readSigned((await cookies()).get(OTP_OK_COOKIE)?.value);
  if (!phone) fail("/login?tab=patient", "That sign-in has expired. Ask for a new code.");
  const id = Number(str(fd, "patientId"));
  const p = (await patientsForPhone(phone)).find((x) => x.id === id && x.user_id);
  if (!p) fail("/login?tab=patient&step=choose", "Choose one of the listed patients.");
  (await cookies()).delete(OTP_OK_COOKIE);
  await startSession(p.user_id!, "patient");
  redirect("/app");
}

/** For the login page: the names offered after a shared-number sign-in. */
export async function pendingChoice(): Promise<{ id: number; name: string }[] | null> {
  const phone = readSigned((await cookies()).get(OTP_OK_COOKIE)?.value);
  if (!phone) return null;
  return (await patientsForPhone(phone)).filter((p) => p.user_id).map((p) => ({ id: p.id, name: p.name }));
}
