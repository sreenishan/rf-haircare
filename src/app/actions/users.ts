"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, nextId, tx } from "@/lib/store";
import { q } from "@/lib/pg";
import { authorize, endAllSessions } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { hashPassword, passwordProblem } from "@/lib/password";
import { cleanMobile, normEmail, validEmail, validMobile } from "@/lib/codes";
import { emailProvider, sendEmail } from "@/lib/email";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { Role } from "@/lib/types";

const CLINIC_ROLES: Role[] = ["doctor", "staff", "owner"];
const back = "/users";

function fail(message: string, path = back): never {
  redirect(failPath(path, message));
}

/** Optional email and mobile from a form; an error message when invalid or taken. */
async function contactFields(fd: FormData, userId?: number): Promise<{ email: string | null; mobile: string | null } | string> {
  const email = normEmail(str(fd, "email"));
  const mobile = cleanMobile(str(fd, "mobile"));
  if (email && !validEmail(email)) return "Enter a valid email address, or leave it empty.";
  if (str(fd, "mobile") && !validMobile(mobile)) return "Enter a 10-digit mobile number, or leave it empty.";
  if (email) {
    const [taken] = await q("SELECT 1 FROM users WHERE email = $1 AND id <> $2", [email, userId ?? 0]);
    if (taken) return "Another user already has that email.";
  }
  return { email: email || null, mobile: mobile || null };
}

/** Owner adds a doctor, staff member or another owner with a temporary password. */
export async function createUser(fd: FormData) {
  const me = await authorize(CAN.users);
  const name = str(fd, "name");
  const username = str(fd, "username").toLowerCase();
  const role = str(fd, "role") as Role;
  const title = str(fd, "title");
  const password = String(fd.get("password") ?? "");
  if (name.length < 2) fail("Enter the person's full name.");
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) fail("Username: 3 to 32 lowercase letters, numbers, dots, dashes or underscores.");
  if (!CLINIC_ROLES.includes(role)) fail("Choose a role.");
  const problem = passwordProblem(password, username);
  if (problem) fail(`Temporary password: ${problem}`);
  const [taken] = await q(
    "SELECT 1 FROM users WHERE username = $1 UNION ALL SELECT 1 FROM access_requests WHERE username = $1 AND status IN ('unverified', 'pending')",
    [username]
  );
  if (taken) fail("That username is already in use.");
  const contact = await contactFields(fd);
  if (typeof contact === "string") fail(contact);
  const hash = await hashPassword(password);
  await tx((s, sql) => {
    const id = nextId(s, "users");
    s.users.push({ id, username, name: name.slice(0, 80), role, title: title.slice(0, 60), active: true, createdAt: new Date().toISOString() });
    sql("UPDATE users SET password_hash = $1, must_change_password = true, email = $2, mobile = $3 WHERE id = $4", [hash, contact.email, contact.mobile, id]);
    audit(s, { by: me.name, action: "User added", detail: `${name} (${username}), ${role}` });
  });
  revalidatePath(back);
  await flash(`${name} added. Give them the temporary password in person; they must change it when they first sign in.`);
  redirect(back);
}

export async function updateUser(fd: FormData) {
  const me = await authorize(CAN.users);
  const id = Number(str(fd, "userId"));
  const role = str(fd, "role") as Role;
  const title = str(fd, "title");
  const name = str(fd, "name");
  if (!CLINIC_ROLES.includes(role)) fail("Choose a role.");
  if (name.length < 2) fail("Enter the person's full name.");
  const contact = await contactFields(fd, id);
  if (typeof contact === "string") fail(contact);
  const [before] = await q<{ email: string | null; mobile: string | null }>("SELECT email, mobile FROM users WHERE id = $1", [id]);
  const err = await tx((s, sql) => {
    const u = s.users.find((x) => x.id === id && x.role !== "patient");
    if (!u) return "User not found.";
    if (u.role === "owner" && role !== "owner" && !s.users.some((x) => x.id !== id && x.role === "owner" && x.active))
      return "The clinic needs at least one active owner.";
    if (u.role === "doctor" && role !== "doctor" && s.patients.some((p) => p.doctorId === id && p.status !== "erased"))
      return `${u.name} is the treating doctor for patients. Move those patients to another doctor first.`;
    const changes = [
      u.role !== role && `role ${u.role} → ${role}`,
      u.name !== name && "name",
      u.title !== title && "title",
      before?.email !== contact.email && "email",
      before?.mobile !== contact.mobile && "mobile",
    ].filter(Boolean);
    u.role = role;
    u.title = title.slice(0, 60);
    u.name = name.slice(0, 80);
    sql("UPDATE users SET email = $1, mobile = $2 WHERE id = $3", [contact.email, contact.mobile, id]);
    if (changes.length) audit(s, { by: me.name, action: "User updated", detail: `${u.username}: ${changes.join(", ")}` });
    return null;
  });
  if (err) fail(err);
  await endAllSessions(id, id === me.id);
  revalidatePath(back);
  await flash("User updated.");
  redirect(back);
}

export async function setUserActive(fd: FormData) {
  const me = await authorize(CAN.users);
  const id = Number(str(fd, "userId"));
  const active = str(fd, "active") === "1";
  if (id === me.id && !active) fail("You can't deactivate your own account.");
  const err = await tx((s) => {
    const u = s.users.find((x) => x.id === id && x.role !== "patient");
    if (!u) return "User not found.";
    if (!active && u.role === "owner" && !s.users.some((x) => x.id !== id && x.role === "owner" && x.active))
      return "The clinic needs at least one active owner.";
    if (!active && u.role === "doctor" && s.patients.some((p) => p.doctorId === id && p.status === "active"))
      return `${u.name} is the treating doctor for active patients. Move those patients to another doctor first.`;
    u.active = active;
    audit(s, { by: me.name, action: active ? "User reactivated" : "User deactivated", detail: u.username });
    return null;
  });
  if (err) fail(err);
  if (!active) await endAllSessions(id);
  revalidatePath(back);
  await flash(active ? "User reactivated." : "User deactivated and signed out.");
  redirect(back);
}

/** Sets a new temporary password; the user must change it at next sign-in. */
export async function resetUserPassword(fd: FormData) {
  const me = await authorize(CAN.users);
  const id = Number(str(fd, "userId"));
  const password = String(fd.get("password") ?? "");
  const [u] = await q<{ username: string; role: string }>("SELECT username, role FROM users WHERE id = $1 AND role <> 'patient'", [id]);
  if (!u) fail("User not found.");
  if (id === me.id) fail("Change your own password from My account.");
  const problem = passwordProblem(password, u.username);
  if (problem) fail(`Temporary password: ${problem}`);
  const hash = await hashPassword(password);
  await tx((s, sql) => {
    sql("UPDATE users SET password_hash = $1, must_change_password = true, failed_logins = 0, locked_until = NULL WHERE id = $2", [hash, id]);
    audit(s, { by: me.name, action: "Password reset", detail: u.username });
  });
  await endAllSessions(id);
  revalidatePath(back);
  await flash("Password reset. They must choose a new one when they sign in.");
  redirect(back);
}

/** Moves every active patient from one doctor to another (before deactivating a doctor). */
export async function reassignPatients(fd: FormData) {
  const me = await authorize(CAN.users);
  const from = Number(str(fd, "fromId"));
  const to = Number(str(fd, "toId"));
  if (from === to) fail("Choose a different doctor.");
  const n = await tx((s) => {
    const target = s.users.find((u) => u.id === to && u.role === "doctor" && u.active);
    const source = s.users.find((u) => u.id === from && u.role === "doctor");
    if (!target || !source) return -1;
    const list = s.patients.filter((p) => p.doctorId === from && p.status !== "erased");
    list.forEach((p) => (p.doctorId = to));
    audit(s, { by: me.name, action: "Patients reassigned", detail: `${list.length} patient(s) from ${source.name} to ${target.name}` });
    return list.length;
  });
  if (n < 0) fail("Choose an active doctor.");
  revalidatePath(back);
  await flash(`${n} patient${n === 1 ? "" : "s"} moved.`);
  redirect(back);
}

/* ---------- Access requests from /register ---------- */

type RequestRow = { id: number; name: string; mobile: string; email: string; role: Role; title: string; username: string; password_hash: string | null };

async function notifyRequester(email: string, subject: string, text: string) {
  if (emailProvider()) await sendEmail(email, subject, `${text}\n\nRF Health · Hair & Scalp`);
}

/** Owner approves a registration: creates the user with the password they chose. */
export async function approveRequest(fd: FormData) {
  const me = await authorize(CAN.users);
  const requestId = Number(str(fd, "requestId"));
  const role = str(fd, "role") as Role;
  const title = str(fd, "title").slice(0, 60);
  if (role !== "doctor" && role !== "staff") fail("Choose doctor or clinic staff.");
  const [r] = await q<RequestRow>(
    "SELECT id, name, mobile, email, role, title, username, password_hash FROM access_requests WHERE id = $1 AND status = 'pending'",
    [requestId]
  );
  if (!r || !r.password_hash) fail("That request was already handled.");
  const [clash] = await q<{ what: string }>(
    "SELECT 'username' AS what FROM users WHERE username = $1 UNION ALL SELECT 'email' FROM users WHERE email = $2 LIMIT 1",
    [r.username, r.email]
  );
  if (clash) fail(`Another user already has this ${clash.what}. Reject the request and ask them to register again.`);
  await tx((s, sql) => {
    const id = nextId(s, "users");
    s.users.push({ id, username: r.username, name: r.name, role, title, active: true, createdAt: new Date().toISOString() });
    sql("UPDATE users SET password_hash = $1, email = $2, mobile = $3, must_change_password = false WHERE id = $4", [r.password_hash, r.email, r.mobile, id]);
    sql(
      "UPDATE access_requests SET status = 'approved', password_hash = NULL, reviewed_at = now(), reviewed_by = $1, user_id = $2, role = $3 WHERE id = $4",
      [me.id, id, role, r.id]
    );
    audit(s, { by: me.name, action: "Access approved", detail: `${r.name} (${r.username}), ${role}` });
  });
  await notifyRequester(
    r.email,
    "Your Hair & Scalp access is approved",
    `Hello ${r.name},\n\nYour access request has been approved. Sign in with your username "${r.username}" or this email, and the password you chose.`
  );
  revalidatePath(back);
  await flash(`${r.name} approved. They can sign in now.`);
  redirect(back);
}

export async function rejectRequest(fd: FormData) {
  const me = await authorize(CAN.users);
  const requestId = Number(str(fd, "requestId"));
  const [r] = await q<{ name: string; email: string; username: string }>(
    `UPDATE access_requests SET status = 'rejected', password_hash = NULL, reviewed_at = now(), reviewed_by = $1
      WHERE id = $2 AND status = 'pending' RETURNING name, email, username`,
    [me.id, requestId]
  );
  if (!r) fail("That request was already handled.");
  await tx((s) => audit(s, { by: me.name, action: "Access rejected", detail: `${r.name} (${r.username})` }));
  await notifyRequester(r.email, "Your Hair & Scalp access request", `Hello ${r.name},\n\nYour access request was not approved. If you think this is a mistake, speak to the clinic owner.`);
  revalidatePath(back);
  await flash(`Request from ${r.name} rejected.`);
  redirect(back);
}
