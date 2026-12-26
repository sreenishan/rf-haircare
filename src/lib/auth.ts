import "server-only";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./store";
import { q } from "./pg";
import { sha256 } from "./password";
import { flash } from "./flash";
import { can, canAccess, landingFor, type Permission } from "./access";
import type { Patient, Role, User } from "./types";

/**
 * Sessions: a random 256-bit id in an http-only cookie. The database keeps
 * only its SHA-256 hash, so a copy of the database cannot be used to sign in.
 * Every server action calls `authorize()` first.
 */

export const SESSION_COOKIE = "hs_session";
const CLINIC_HOURS = 12;
/** Clinic users who tick "Remember me" on their own device. */
const CLINIC_REMEMBER_DAYS = 7;
const PATIENT_DAYS = 30;

export type SignedInUser = User & { mustChangePassword: boolean };

/** Cookies are marked Secure unless the app is served over plain http on a LAN. */
export function secureCookies(): boolean {
  if (process.env.SECURE_COOKIES === "0") return false;
  if (process.env.SECURE_COOKIES === "1") return true;
  return process.env.NODE_ENV === "production" && (process.env.APP_URL ?? "").startsWith("https://");
}

type SessionRow = {
  id: number;
  username: string | null;
  name: string;
  role: Role;
  title: string;
  patient_id: number | null;
  active: boolean;
  created_at: Date;
  must_change_password: boolean;
  patient_status: string | null;
  clinic_ids: number[] | null;
  permissions: User["permissions"] | null;
};

export const getCurrentUser = cache(async (): Promise<SignedInUser | null> => {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!id || id.length < 20 || id.length > 100) return null;
  const rows = await q<SessionRow>(
    `UPDATE auth_sessions s SET last_seen_at = now()
       FROM users u LEFT JOIN patients p ON p.id = u.patient_id
      WHERE s.id_hash = $1 AND s.expires_at > now() AND u.id = s.user_id
      RETURNING u.id, u.username, u.name, u.role, u.title, u.patient_id, u.active, u.created_at,
                u.must_change_password, u.clinic_ids, u.permissions, p.status AS patient_status`,
    [sha256(id)]
  );
  const r = rows[0];
  if (!r || !r.active) return null;
  if (r.role === "patient" && (!r.patient_id || r.patient_status === "erased")) return null;
  return {
    id: r.id,
    username: r.username ?? "",
    name: r.name,
    role: r.role,
    title: r.title,
    patientId: r.patient_id ?? undefined,
    active: r.active,
    createdAt: r.created_at.toISOString(),
    clinicIds: r.clinic_ids ?? undefined,
    permissions: r.permissions ?? undefined,
    mustChangePassword: r.must_change_password,
  };
});

export async function startSession(userId: number, role: Role, remember = false) {
  const id = randomBytes(32).toString("base64url");
  const ms =
    role === "patient" ? PATIENT_DAYS * 86_400_000 : remember ? CLINIC_REMEMBER_DAYS * 86_400_000 : CLINIC_HOURS * 3_600_000;
  const expiresAt = new Date(Date.now() + ms);
  const ua = ((await headers()).get("user-agent") ?? "").slice(0, 200);
  await q("DELETE FROM auth_sessions WHERE expires_at < now()");
  await q("INSERT INTO auth_sessions (id_hash, user_id, expires_at, user_agent) VALUES ($1, $2, $3, $4)", [sha256(id), userId, expiresAt, ua]);
  await q("UPDATE users SET last_login_at = now() WHERE id = $1", [userId]);
  (await cookies()).set(SESSION_COOKIE, id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    expires: expiresAt,
    secure: secureCookies(),
  });
}

export async function endSession() {
  const jar = await cookies();
  const id = jar.get(SESSION_COOKIE)?.value;
  if (id) await q("DELETE FROM auth_sessions WHERE id_hash = $1", [sha256(id)]);
  jar.delete(SESSION_COOKIE);
}

/** Signs a user out everywhere, optionally keeping the current session. */
export async function endAllSessions(userId: number, keepCurrent = false) {
  const id = keepCurrent ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  if (id) await q("DELETE FROM auth_sessions WHERE user_id = $1 AND id_hash <> $2", [userId, sha256(id)]);
  else await q("DELETE FROM auth_sessions WHERE user_id = $1", [userId]);
}

/**
 * For pages: the signed-in user, or the login page. Also stops someone without
 * the right for this address: the layout alone would miss a move between two
 * pages, because layouts are not drawn again then.
 */
export async function requireUser(): Promise<SignedInUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const pathname = (await headers()).get("x-pathname");
  if (pathname && !canAccess(user, pathname)) redirect(landingFor(user));
  return user;
}

/** For patient-app pages: the signed-in patient and their record. */
export async function requirePatient(): Promise<{ user: SignedInUser; patient: Patient }> {
  const user = await requireUser();
  if (user.role !== "patient" || !user.patientId) redirect(landingFor(user));
  const patient = (await db()).patients.find((p) => p.id === user.patientId);
  if (!patient || patient.status === "erased") redirect("/login");
  return { user, patient };
}

/**
 * Gate for server actions. Signed out → login. Signed in without the right →
 * back where they came from with an error toast. With a list, one of the
 * rights is enough. A clinic user who still has a temporary password can only
 * change it.
 */
export async function authorize(need: Permission | Permission[] | "patient" | "doctor"): Promise<SignedInUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/account?first=1");
  const allowed = need === "patient" || need === "doctor" ? user.role === need : [need].flat().some((n) => can(user, n));
  if (!allowed) {
    await flash("You don't have the right to do that. Ask the clinic owner.", "error");
    const back = (await headers()).get("referer");
    let path = landingFor(user);
    if (back) {
      try {
        path = new URL(back).pathname + new URL(back).search;
      } catch {}
    }
    redirect(path);
  }
  return user;
}

/** Patients may act only on their own record. */
export async function authorizePatient(): Promise<{ user: SignedInUser; patientId: number }> {
  const user = await authorize("patient");
  if (!user.patientId) redirect("/login");
  return { user, patientId: user.patientId };
}

/** True until the first clinic owner has been created. */
export async function needsSetup(): Promise<boolean> {
  const r = await q<{ n: number }>("SELECT count(*)::int AS n FROM users WHERE role = 'owner'");
  return r[0].n === 0;
}
