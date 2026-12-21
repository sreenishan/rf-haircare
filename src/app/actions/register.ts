"use server";

import { redirect } from "next/navigation";
import { q } from "@/lib/pg";
import { audit, nextId, tx } from "@/lib/store";
import { startSession } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { flash } from "@/lib/flash";
import { hashPassword, passwordProblem } from "@/lib/password";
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
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { Role } from "@/lib/types";

/**
 * Sign-up on /register. Every sign-up gets a working account straight away
 * (the clinic owner chose open sign-up): the first person to sign up becomes
 * the clinic owner, everyone after joins as a doctor or clinic staff. When
 * email is set up, the address is confirmed with a code first. The owner can
 * deactivate any account under Users.
 */

const BACK = "/register";
const COOKIE = "hs_register";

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
       UNION SELECT username FROM access_requests WHERE username LIKE $1 AND status = 'unverified'`,
      [`${base}%`]
    )).map((r) => r.username)
  );
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) if (!taken.has(`${base}${i}`)) return `${base}${i}`;
  return `${base}${Date.now() % 100000}`;
}

type NewAccount = { name: string; mobile: string; email: string; role: "doctor" | "staff"; username: string; hash: string };

/** Creates the user (owner if the clinic has none yet), signs them in and opens their workspace. */
async function createAccount(a: NewAccount, verified: boolean): Promise<never> {
  const created = await tx((s, sql) => {
    if (s.users.some((u) => u.role !== "patient" && u.username === a.username)) return null;
    const first = !s.users.some((u) => u.role === "owner");
    const role: Role = first ? "owner" : a.role;
    const id = nextId(s, "users");
    s.users.push({ id, username: a.username, name: a.name, role, title: first ? "Clinic owner" : "", active: true, createdAt: new Date().toISOString() });
    sql("UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4", [a.hash, a.email, a.mobile, id]);
    audit(s, { by: a.name, action: "Account created", detail: `${a.username}, ${role}${first ? " (first account, clinic owner)" : ""}${verified ? ", email confirmed" : ""}` });
    return { id, role, first };
  });
  if (!created) fail("That account was just created. Sign in instead.", "/login");
  await notifyOwners(a, created.role, created.first);
  await startSession(created.id, created.role);
  await flash(
    created.first
      ? `Welcome, ${a.name}. You're the clinic owner. Your username is ${a.username}; you can also sign in with your email.`
      : `Welcome, ${a.name}. Your username is ${a.username}; you can also sign in with your email.`
  );
  redirect(landingFor(created.role));
}

async function notifyOwners(a: NewAccount, role: Role, first: boolean) {
  if (first || !emailProvider()) return;
  const owners = await q<{ email: string }>("SELECT email FROM users WHERE role = 'owner' AND active AND email IS NOT NULL");
  const url = `${(process.env.APP_URL ?? "").replace(/\/$/, "")}/users`;
  await Promise.all(
    owners.map((o) =>
      sendEmail(
        o.email,
        "New Hair & Scalp account",
        `${a.name} (${a.email}) has signed up as ${role === "doctor" ? "a doctor" : "clinic staff"}.\n\nIf you don't know this person, deactivate the account under Users: ${url}\n\nRF Health · Hair & Scalp`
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

  // Unconfirmed sign-ups are dropped after a day, or when the same person starts again.
  await q("DELETE FROM access_requests WHERE status = 'unverified' AND (created_at < now() - interval '1 day' OR email = $1)", [email]);
  const [taken] = await q("SELECT 1 FROM users WHERE email = $1", [email]);
  if (taken) fail("This email already has an account. Sign in, or use Forgot password.");

  const username = await usernameFor(email);
  const hash = await hashPassword(password);

  if (!emailProvider()) await createAccount({ name, mobile, email, role, username, hash }, false);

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
  await setFlowCookie(COOKIE, String(id), EMAIL_CODE_MINUTES, BACK);
  redirect("/register?step=verify");
}

/**
 * Patient self-registration on /register?mode=patient.
 * Creates a patient record (or links to an existing one with the same mobile)
 * and a user account in one transaction. No email verification step.
 */
export async function submitPatientRegistration(fd: FormData): Promise<never> {
  const PBACK = "/register?mode=patient";
  const pfail = (msg: string): never => redirect(failPath(PBACK, msg));

  const name    = str(fd, "name");
  const mobile  = cleanMobile(str(fd, "mobile"));
  const email   = normEmail(str(fd, "email"));
  const age     = Number(str(fd, "age")) || 0;
  const sex     = str(fd, "sex") as "M" | "F" | "O";
  const pattern = str(fd, "pattern") as "male" | "female" | "patchy";
  const city    = str(fd, "city") || "";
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

  const username = await usernameFor(email);
  const hash = await hashPassword(password);

  // Find a default doctor (first doctor, then owner, then any active user)
  const [defaultDoctor] = await q<{ id: number }>(
    `SELECT id FROM users WHERE role = 'doctor' AND active
     UNION ALL SELECT id FROM users WHERE role = 'owner' AND active
     UNION ALL SELECT id FROM users WHERE active
     LIMIT 1`
  );
  if (!defaultDoctor) pfail("The clinic has not been set up yet. Please contact the clinic to register.");

  const result = await tx((s, sql) => {
    // 1. Check for an existing patient record with this mobile that has no linked login
    const existingPhone = mobile.replace(/\D/g, "");
    const existing = s.patients.find(
      (p) =>
        p.phone.replace(/\D/g, "") === existingPhone &&
        p.status !== "erased" &&
        !s.users.some((u) => u.patientId === p.id)
    );

    let patientId: number;
    if (existing) {
      patientId = existing.id;
    } else {
      // 2. Create a new patient record
      patientId = nextId(s, "patients");
      const now = new Date();
      const uhid = `RFH/${now.getFullYear()}/${String(nextId(s, `uhid${now.getFullYear()}`)).padStart(5, "0")}`;
      s.patients.push({
        id: patientId,
        uhid,
        name,
        age,
        sex,
        phone: existingPhone,
        city,
        source: "app",
        doctorId: defaultDoctor.id,
        enrolledAt: now.toISOString(),
        status: "active",
        pattern,
      });
    }

    // 3. Create the user account
    const userId = nextId(s, "users");
    s.users.push({
      id: userId,
      username,
      name,
      role: "patient",
      title: "",
      patientId,
      active: true,
      createdAt: new Date().toISOString(),
    });
    sql(
      "UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4",
      [hash, email, mobile, userId]
    );
    audit(s, { by: name, action: "Patient self-registered", detail: `${username}, linked to patient ${patientId}` });
    return { userId, patientId: patientId };
  });

  await startSession(result.userId, "patient");
  await flash(`Welcome, ${name}! Your Hair & Scalp account is ready.`);
  redirect("/app");
}

export async function verifyRegistration(fd: FormData) {
  const id = Number(await readFlowCookie(COOKIE));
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
  await q("UPDATE access_requests SET status = 'approved', verified_at = now(), reviewed_at = now(), password_hash = NULL WHERE id = $1", [id]);
  await clearFlowCookie(COOKIE, BACK);
  await createAccount({ name: r.name, mobile: r.mobile, email: r.email, role: r.role, username: r.username, hash: r.password_hash }, true);
}
