import "server-only";
import { q } from "./pg";
import { worksAt } from "./clinics";
import type { User } from "./types";

/**
 * Video calls. The two browsers talk to each other directly; this only tells
 * them how to find each other, with short messages kept for a day.
 * Rooms: "r12" is review 12, "v5" is appointment 5.
 */
export type Side = "doctor" | "patient";
export type SignedIn = Pick<User, "id" | "role" | "patientId" | "clinicIds">;

/** Someone who has not asked for messages for this long has left. */
const GONE = "15 seconds";
/** The patient can join this long before the time. */
export const EARLY_MINUTES = 30;

/** The side this person takes in the room, or null if the room is not theirs or not open. */
export async function sideIn(room: string, user: SignedIn): Promise<Side | null> {
  const m = /^([rv])(\d{1,9})$/.exec(room);
  if (!m || (user.role !== "doctor" && user.role !== "patient")) return null;
  const [r] = await q<{ patient_id: number; clinic_id: number; ok: boolean; soon: boolean }>(
    m[1] === "r"
      ? "SELECT r.patient_id, p.clinic_id, r.mode = 'online' AND r.status = 'scheduled' AND p.status = 'active' AS ok, r.due_date = current_date AS soon FROM reviews r JOIN patients p ON p.id = r.patient_id WHERE r.id = $1"
      : `SELECT a.patient_id, a.clinic_id, a.mode = 'online' AND a.status IN ('booked', 'arrived') AND p.status = 'active' AS ok,
                now() BETWEEN a.scheduled_at - interval '${EARLY_MINUTES} minutes' AND a.scheduled_at + interval '12 hours' AS soon
         FROM appointments a JOIN patients p ON p.id = a.patient_id WHERE a.id = $1`,
    [Number(m[2])]
  );
  if (!r?.ok) return null;
  if (user.role === "doctor") return worksAt(user, r.clinic_id) ? "doctor" : null;
  return r.patient_id === user.patientId && r.soon ? "patient" : null;
}

export type Signal = { id: number; kind: string; peer: string; payload: unknown };

export async function markPresent(room: string, side: Side, peer: string) {
  await q(
    "INSERT INTO call_presence (room, side, peer, seen_at) VALUES ($1, $2, $3, now()) ON CONFLICT (room, side) DO UPDATE SET peer = EXCLUDED.peer, seen_at = now()",
    [room, side, peer]
  );
}

export async function saySignal(room: string, side: Side, peer: string, to: string | null, kind: string, payload: unknown) {
  const [r] = await q<{ id: string }>("INSERT INTO call_signals (room, side, peer, to_peer, kind, payload) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id", [room, side, peer, to, kind, JSON.stringify(payload ?? null)]);
  if (kind === "hello") {
    await q("DELETE FROM call_signals WHERE created_at < now() - interval '1 day'");
    // The visit has begun: it stays open for the patient even if the call runs long.
    if (side === "doctor" && room[0] === "v") await q("UPDATE appointments SET status = 'arrived', arrived_at = now() WHERE id = $1 AND status = 'booked'", [Number(room.slice(1))]);
  }
  if (kind === "bye") await q("DELETE FROM call_presence WHERE room = $1 AND side = $2 AND peer = $3", [room, side, peer]);
  return Number(r.id);
}

export async function hearSignals(room: string, side: Side, peer: string, after: number): Promise<Signal[]> {
  const rows = await q<{ id: string; kind: string; peer: string; payload: unknown }>(
    "SELECT id, kind, peer, payload FROM call_signals WHERE room = $1 AND id > $2 AND side <> $3 AND (to_peer IS NULL OR to_peer = $4) ORDER BY id LIMIT 200",
    [room, after, side, peer]
  );
  return rows.map((r) => ({ ...r, id: Number(r.id) }));
}

export async function isOtherHere(room: string, side: Side): Promise<boolean> {
  return (await q(`SELECT 1 FROM call_presence WHERE room = $1 AND side <> $2 AND seen_at > now() - interval '${GONE}'`, [room, side])).length > 0;
}

/** Calls where the other person is waiting for this one right now. */
export async function whoIsWaiting(user: SignedIn): Promise<{ room: string; name: string }[]> {
  if (user.role !== "doctor" && user.role !== "patient") return [];
  const other = user.role === "doctor" ? "patient" : "doctor";
  const rows = await q<{ room: string; name: string }>(
    `SELECT c.room, CASE WHEN $1 = 'doctor' THEN p.name ELSE coalesce(d.name, '') END AS name
     FROM call_presence c
     LEFT JOIN reviews r ON c.room = 'r' || r.id
     LEFT JOIN appointments a ON c.room = 'v' || a.id
     JOIN patients p ON p.id = coalesce(r.patient_id, a.patient_id)
     LEFT JOIN users d ON d.id = coalesce(a.doctor_id, p.doctor_id)
     WHERE c.side = $2 AND c.seen_at > now() - interval '${GONE}'
       AND (r.status = 'scheduled' OR a.status IN ('booked', 'arrived'))
       AND CASE WHEN $1 = 'doctor' THEN (a.id IS NOT NULL AND a.doctor_id IS NULL AND a.clinic_id = ANY($5)) OR coalesce(a.doctor_id, p.doctor_id) = $3 ELSE p.id = $4 END
       AND NOT EXISTS (SELECT 1 FROM call_presence m WHERE m.room = c.room AND m.side = $1 AND m.seen_at > now() - interval '${GONE}')
     ORDER BY c.seen_at LIMIT 3`,
    [user.role, other, user.id, user.patientId ?? null, user.clinicIds ?? []]
  );
  return rows;
}

/**
 * Servers that help two browsers connect. STUN only tells a browser its own
 * internet address. Some mobile networks also need a TURN server, which passes
 * the (encrypted) call on: set CALL_TURN_URL, CALL_TURN_USER and CALL_TURN_PASS.
 */
export function iceServers() {
  const env = (k: string) => (process.env[k] ?? "").trim();
  const list: { urls: string[]; username?: string; credential?: string }[] = [{ urls: [env("CALL_STUN_URL") || "stun:stun.cloudflare.com:3478"] }];
  if (env("CALL_TURN_URL")) list.push({ urls: env("CALL_TURN_URL").split(",").map((u) => u.trim()), username: env("CALL_TURN_USER"), credential: env("CALL_TURN_PASS") });
  return list;
}
