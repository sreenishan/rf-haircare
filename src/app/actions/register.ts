"use server";

import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { q } from "@/lib/pg";
import { audit, nextId, tx } from "@/lib/store";
import { startSession } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { flash } from "@/lib/flash";
import { hashPassword, hmac, passwordProblem, safeEqualHex } from "@/lib/password";
import { emailProvider, sendEmail } from "@/lib/email";
import {
  checkEmailCode,
  clearFlowCookie,
  cleanMobile,
  codeRateProblem,
  EMAIL_CODE_MINUTES,
  issueEmailCode,
  normEmail,
  readFlowCookie,
  setFlowCookie,
  validEmail,
  validMobile,
} from "@/lib/codes";
import { clinicForCode } from "@/lib/clinic-code";
import { newUhid } from "@/lib/clinics";
import { sendOtp, smsProvider } from "@/lib/sms";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";

/**
 * Sign-up on /register. The first person to sign up becomes the clinic owner.
 * Doctors and staff after that need the clinic code from the owner, because
 * their account can open patient records; with it they are in at once. When
 * email is set up the address is confirmed with a code first.
 */

const BACK = "/register";
/** Signed "id:clinic" or "id:first": the clinic whose code was given. */
const COOKIE = "hs_register";
const OWNER_EXISTS = "This clinic already has an owner. Ask them for the clinic code, then sign up again.";

function fail(message: string, path = BACK): never {
  redirect(failPath(path, message));
}

/** A unique username made from the email, e.g. anitha.rao@clinic.com -> anitha.rao */
async function usernameFor(email: string): Promise<string> {
  let base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+|[._-]+$/g, "").slice(0, 26);
  if (base.length < 3) base = `user${base}`;
  const taken = new Set(
    (await q<{ username: string }>(
      `SELECT username FROM users WHERE username LIKE $1
       UNION SELECT username FROM access_requests WHERE username LIKE $1 AND status IN ('unverified', 'pending')`,
      [`${base}%`]
    )).map((r) => r.username)
  );
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
  return `${base}${Date.now() % 100000}`;
}

type NewAccount = { name: string; mobile: string; email: string; role: "doctor" | "staff"; username: string; hash: string };

/** The first account: creates the clinic owner and signs them in. False when the clinic already has an owner. */
async function createOwner(a: NewAccount, verified: boolean): Promise<false> {
  const id = await tx((s, sql) => {
    if (s.users.some((u) => u.role === "owner" || u.username === a.username)) return null;
    const id = nextId(s, "users");
    s.users.push({ id, username: a.username, name: a.name, role: "owner", title: "Clinic owner", active: true, createdAt: new Date().toISOString() });
    sql("UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4", [a.hash, a.email, a.mobile, id]);
    audit(s, { by: a.name, action: "Account created", detail: `${a.username}, owner (first account, clinic owner)${verified ? ", email confirmed" : ""}` });
    return id;
  });
  if (!id) return false;
  await startSession(id, "owner");
  await flash(`Welcome, ${a.name}. You're the clinic owner. Your username is ${a.username}; you can also sign in with your email.`);
  redirect(landingFor({ role: "owner" }));
}

/** A doctor or staff member who gave the clinic code: creates the account and signs them in. */
async function createMember(a: NewAccount, clinicId: number, verified: boolean, requestId?: number): Promise<never> {
  let id = 0;
  try {
    id = await tx((s, sql) => {
      const id = nextId(s, "users");
      s.users.push({ id, username: a.username, name: a.name, role: a.role, title: "", active: true, createdAt: new Date().toISOString(), clinicIds: [clinicId] });
      sql("UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4", [a.hash, a.email, a.mobile, id]);
      if (requestId) sql("UPDATE access_requests SET status = 'approved', password_hash = NULL, reviewed_at = now(), user_id = $1 WHERE id = $2", [id, requestId]);
      audit(s, { by: a.name, action: "Account created", detail: `${a.username}, ${a.role}, with the clinic code${verified ? ", email confirmed" : ""}` });
      return id;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") fail("This email already has an account. Sign in, or use Forgot password.");
    throw e;
  }
  await tellOwners(a);
  await startSession(id, a.role);
  await flash(`Welcome, ${a.name}. Your username is ${a.username}; you can also sign in with your email.`);
  redirect(landingFor(a));
}

async function tellOwners(a: Pick<NewAccount, "name" | "email" | "role">) {
  if (!emailProvider()) return;
  const owners = await q<{ email: string }>("SELECT email FROM users WHERE role = 'owner' AND active AND email IS NOT NULL");
  const url = `${(process.env.APP_URL ?? "").replace(/\/$/, "")}/users`;
  await Promise.all(
    owners.map((o) =>
      sendEmail(
        o.email,
        "Someone joined your clinic",
        `${a.name} (${a.email}) joined as ${a.role === "doctor" ? "a doctor" : "clinic staff"} with your clinic code.\n\nIf you don't know this person, take away their access and make a new code under Users: ${url}\n\nRF Health · Hair & Scalp`
      )
    )
  );
}

export async function submitRegistration(fd: FormData) {
  const name = str(fd, "name");
  const mobile = cleanMobile(str(fd, "mobile"));
  const email = normEmail(str(fd, "email"));
  const password = String(fd.get("password") ?? "");
  const confirm = String(fd.get("confirm_password") ?? "");
  const [{ owners }] = await q<{ owners: number }>("SELECT count(*)::int AS owners FROM users WHERE role = 'owner'");
  const role = (owners === 0 ? "doctor" : str(fd, "role")) as "doctor" | "staff";

  if (name.length < 2 || name.length > 80) fail("Enter your full name.");
  if (!validMobile(mobile)) fail("Enter your 10-digit mobile number.");
  if (!validEmail(email)) fail("Enter a valid email address.");
  if (role !== "doctor" && role !== "staff") fail("Choose whether you are a doctor or clinic staff.");
  const problem = passwordProblem(password, email.split("@")[0]);
  if (problem) fail(problem);
  if (confirm && confirm !== password) fail("Passwords do not match.");
  if (fd.get("agree") !== "on") fail("Confirm that you work at this clinic.");
  // Before anything about existing accounts is looked up or shown.
  const clinicId = owners > 0 ? await clinicForCode(str(fd, "clinic_code")) : undefined;
  if (owners > 0 && !clinicId) fail("That clinic code is not correct. Ask the clinic owner for it.");

  // Unfinished sign-ups are dropped after a day, or when the same person starts again.
  await q("DELETE FROM access_requests WHERE status IN ('unverified', 'pending') AND (created_at < now() - interval '1 day' OR email = $1)", [email]);
  const [taken] = await q("SELECT 1 FROM users WHERE email = $1", [email]);
  if (taken) fail("This email already has an account. Sign in, or use Forgot password.");

  const username = await usernameFor(email);
  const hash = await hashPassword(password);

  if (emailProvider() === null) {
    const account = { name, mobile, email, role, username, hash };
    if (clinicId) await createMember(account, clinicId, false);
    await createOwner(account, false);
    fail(OWNER_EXISTS);
  }
  const wait = await codeRateProblem(email, "register");
  if (wait) fail(wait);
  let id: number;
  try {
    const [row] = await q<{ id: number }>(
      `INSERT INTO access_requests (name, mobile, email, role, title, username, password_hash, status)
       VALUES ($1, $2, $3, $4, '', $5, $6, 'unverified') RETURNING id`,
      [name, mobile, email, role, username, hash]
    );
    id = row.id;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") fail("A sign-up with this email is already waiting for its code. Try again in a minute.");
    throw e;
  }
  if (!(await issueEmailCode(email, "register", true))) {
    await q("DELETE FROM access_requests WHERE id = $1", [id]);
    fail("We couldn't send the email just now. Try again in a few minutes.");
  }
  await setFlowCookie(COOKIE, `${id}:${clinicId ?? "first"}`, EMAIL_CODE_MINUTES, BACK);
  redirect("/register?step=verify");
}

const PATIENT_BACK = "/register?mode=patient";
const PATIENT_VERIFY = "/register?mode=patient&step=verify";
const PATIENT_COOKIE = "hs_patient_signup";
const SMS_CODE_MINUTES = 10;
const SMS_ATTEMPTS = 5;

const signupHash = (mobile: string, code: string) => hmac(`patient-signup|${mobile}|${code}`);

/**
 * Patient self-registration on /register?mode=patient, step 1: check the form
 * and text a code to the number. Nothing about existing patients is read or
 * shown here; that waits until the number is proven (verifyPatientRegistration).
 */
export async function submitPatientRegistration(fd: FormData): Promise<never> {
  const pfail = (msg: string): never => redirect(failPath(PATIENT_BACK, msg));
  if (!smsProvider()) pfail("Sign-up online is not available. Ask the clinic to show you your app QR code.");

  const name    = str(fd, "name");
  const mobile  = cleanMobile(str(fd, "mobile"));
  const email   = normEmail(str(fd, "email"));
  const age     = Number(str(fd, "age")) || 0;
  const sex     = str(fd, "sex") as "M" | "F" | "O";
  const pattern = str(fd, "pattern") as "male" | "female" | "patchy";
  const city    = str(fd, "city").slice(0, 60);
  const password        = String(fd.get("password") ?? "");
  const confirmPassword = String(fd.get("confirm_password") ?? "");

  if (name.length < 2 || name.length > 80) pfail("Enter your full name.");
  if (!validMobile(mobile)) pfail("Enter your 10-digit mobile number.");
  if (!validEmail(email)) pfail("Enter a valid email address.");
  if (!Number.isInteger(age) || age < 1 || age > 110) pfail("Enter your age (1–110).");
  if (!["M", "F", "O"].includes(sex)) pfail("Choose your sex.");
  if (!["male", "female", "patchy"].includes(pattern)) pfail("Choose your hair loss type.");
  const problem = passwordProblem(password);
  if (problem) pfail(problem);
  if (confirmPassword && confirmPassword !== password) pfail("Passwords do not match.");
  if (fd.get("agree") !== "on") pfail("Confirm your consent to continue.");

  // Duplicate email check
  const [taken] = await q("SELECT 1 FROM users WHERE email = $1", [email]);
  if (taken) pfail("This email already has an account. Sign in or use Forgot password.");

  await q("DELETE FROM patient_signups WHERE created_at < now() - interval '1 day'");
  const [recent] = await q<{ last_minute: number; last_hour: number }>(
    `SELECT count(*) FILTER (WHERE created_at > now() - interval '60 seconds')::int AS last_minute,
            count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS last_hour
       FROM patient_signups WHERE mobile = $1`,
    [mobile]
  );
  if (recent.last_minute > 0) pfail("A code was just sent. Wait a minute before asking for another.");
  if (recent.last_hour >= 5) pfail("Too many codes requested. Try again in an hour.");

  const hash = await hashPassword(password);
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const [row] = await q<{ id: string }>(
    `INSERT INTO patient_signups (name, mobile, email, age, sex, pattern, city, password_hash, code_hash, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() + interval '${SMS_CODE_MINUTES} minutes') RETURNING id`,
    [name, mobile, email, age, sex, pattern, city, hash, signupHash(mobile, code)]
  );
  if (!(await sendOtp(mobile, code))) pfail("We couldn't send the SMS just now. Try again in a few minutes.");
  await setFlowCookie(PATIENT_COOKIE, String(row.id), SMS_CODE_MINUTES, BACK);
  redirect(PATIENT_VERIFY);
}

type PatientSignup = { name: string; mobile: string; email: string; age: number; sex: "M" | "F" | "O"; pattern: "male" | "female" | "patchy"; city: string; password_hash: string; code_hash: string };

/** Step 2: the code proves the number, then the account is made. */
export async function verifyPatientRegistration(fd: FormData): Promise<never> {
  const id = Number(await readFlowCookie(PATIENT_COOKIE));
  if (!id) fail("That code has expired. Fill in the form again.", PATIENT_BACK);
  const code = str(fd, "code").replace(/\D/g, "");
  if (code.length !== 6) fail("Enter the 6-digit code from the SMS.", PATIENT_VERIFY);
  // Counts the try before checking it, so parallel guesses can't get extra tries.
  const [r] = await q<PatientSignup & { attempts: number }>(
    `UPDATE patient_signups SET attempts = attempts + 1 WHERE id = $1 AND expires_at > now() AND attempts < ${SMS_ATTEMPTS}
     RETURNING name, mobile, email, age, sex, pattern, city, password_hash, code_hash, attempts`,
    [id]
  );
  if (!r) fail("That code has expired. Fill in the form again.", PATIENT_BACK);
  if (!safeEqualHex(r.code_hash, signupHash(r.mobile, code))) {
    if (r.attempts >= SMS_ATTEMPTS) fail("Too many wrong codes. Fill in the form again.", PATIENT_BACK);
    fail("That code is not correct.", PATIENT_VERIFY);
  }
  // Used once: a second submit of the same code finds nothing.
  const used = await q("DELETE FROM patient_signups WHERE id = $1 RETURNING id", [id]);
  if (!used.length) fail("That code was already used. Sign in instead.", "/login?tab=patient");
  await clearFlowCookie(PATIENT_COOKIE, BACK);

  const [taken] = await q("SELECT 1 FROM users WHERE email = $1", [r.email]);
  if (taken) fail("This email already has an account. Sign in or use Forgot password.", PATIENT_BACK);
  const [defaultDoctor] = await q<{ id: number; clinic_ids: number[] | null }>(
    `SELECT id, clinic_ids FROM users WHERE role IN ('doctor', 'owner') AND active ORDER BY (role = 'doctor') DESC, id LIMIT 1`
  );
  if (!defaultDoctor) fail("The clinic has not been set up yet. Please contact the clinic to register.", PATIENT_BACK);
  const username = await usernameFor(r.email);

  const result = await tx((s, sql) => {
    // Families share numbers, so the number alone doesn't say whose record it
    // is: the first name and sex must match too.
    const first = (n: string) => n.trim().toLowerCase().split(/\s+/)[0];
    const same = s.patients.filter(
      (p) => p.phone.replace(/\D/g, "").slice(-10) === r.mobile && p.status !== "erased" && first(p.name) === first(r.name) && p.sex === r.sex
    );
    if (same.some((p) => s.users.some((u) => u.patientId === p.id))) return null;
    const now = new Date();
    let patient = same.length === 1 ? same[0] : undefined;
    const linked = Boolean(patient);
    // A visit the front desk already booked for them becomes theirs in the app.
    const booked = s.appointments.filter(
      (a) => !a.patientId && (a.status === "booked" || a.status === "arrived") && a.phone === r.mobile && first(a.name) === first(r.name) && (!a.sex || a.sex === r.sex)
    );
    if (!patient) {
      // They choose their clinic with the first visit; until then it is the doctor's.
      const clinicId = booked[0]?.clinicId ?? defaultDoctor.clinic_ids?.[0] ?? s.clinics[0].id;
      patient = {
        id: nextId(s, "patients"),
        clinicId,
        uhid: newUhid(s, clinicId, now),
        name: r.name,
        age: r.age,
        sex: r.sex,
        phone: r.mobile,
        city: r.city,
        source: "app",
        doctorId: defaultDoctor.id,
        enrolledAt: now.toISOString(),
        status: "active",
        pattern: r.pattern,
        appCodeTries: 0,
      };
      s.patients.push(patient);
    }
    for (const a of booked) {
      a.patientId = patient.id;
      if (!linked && a.doctorId) patient.doctorId = a.doctorId;
    }
    // The number is proven, so signing in by SMS works from now on.
    patient.appActivatedAt = now.toISOString();
    patient.appCode = undefined;
    const userId = nextId(s, "users");
    s.users.push({ id: userId, username, name: r.name, role: "patient", title: "", patientId: patient.id, active: true, createdAt: now.toISOString() });
    sql("UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4", [r.password_hash, r.email, r.mobile, userId]);
    audit(s, { by: r.name, action: "Patient self-registered", patientId: patient.id, detail: `${username}, mobile confirmed by SMS, ${linked ? "linked to the clinic's record" : "new record"}` });
    return { userId };
  });
  if (!result) fail("You already have an account with this number. Sign in instead.", "/login?tab=patient");

  await startSession(result.userId, "patient");
  await flash(`Welcome, ${r.name}! Your Hair & Scalp account is ready.`);
  redirect("/app");
}

export async function verifyRegistration(fd: FormData) {
  const [rawId, kind] = ((await readFlowCookie(COOKIE)) ?? "").split(":");
  const id = Number(rawId);
  if (!id) fail("That code has expired. Fill in the form again.");
  const [r] = await q<{ name: string; mobile: string; email: string; role: "doctor" | "staff"; username: string; password_hash: string | null }>(
    "SELECT name, mobile, email, role, username, password_hash FROM access_requests WHERE id = $1 AND status = 'unverified'",
    [id]
  );
  if (!r || !r.password_hash) fail("That sign-up has expired. Fill in the form again.");
  const check = await checkEmailCode(r.email, "register", str(fd, "code"));
  if (!check.ok) fail(check.message, check.expired ? BACK : "/register?step=verify");
  const [taken] = await q("SELECT 1 FROM users WHERE email = $1", [r.email]);
  if (taken) fail("This email already has an account. Sign in instead.", "/login");
  await clearFlowCookie(COOKIE, BACK);
  const moved = await q("UPDATE access_requests SET status = 'approved', verified_at = now(), reviewed_at = now(), password_hash = NULL WHERE id = $1 AND status = 'unverified' RETURNING id", [id]);
  if (!moved.length) fail("That sign-up was already used. Sign in instead.", "/login");
  const account = { name: r.name, mobile: r.mobile, email: r.email, role: r.role, username: r.username, hash: r.password_hash };
  if (Number(kind)) await createMember(account, Number(kind), true, id);
  await createOwner(account, true);
  // Someone else became the owner a moment ago, and this person gave no clinic code.
  fail(OWNER_EXISTS);
}
