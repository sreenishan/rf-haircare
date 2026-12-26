import { doctorsHere } from "./clinics";
import { toMinutes, type Busy } from "./slots";
import type { DoctorLeave, Store, User } from "./types";
import { addDays, isoDay } from "./utils";

/**
 * When a doctor is not in. Visits can be booked at any time of any day; only
 * the doctor's own choices close a time: usual days off (per clinic), leave,
 * part of a day, and extra days on which they come in after all.
 */

export const DAY = 24 * 60;
/** How far ahead the clinic books. */
export const AHEAD = 181;

export type AwayPart = { start: number; end: number; why: "leave" | "off" };

const linesOn = (s: Store, doctorId: number, date: string) => s.leaves.filter((l) => l.doctorId === doctorId && l.fromDate <= date && date <= l.toDate);
const weekdayOf = (date: string) => new Date(`${date}T00:00:00`).getDay();

export const usuallyOff = (doctor: User, date: string, clinicId: number) => Boolean(doctor.weeklyOff?.[clinicId]?.includes(weekdayOf(date)));

/** The parts of this day when the doctor is not at this clinic. */
export function awayOn(s: Store, doctor: User, date: string, clinicId: number): AwayPart[] {
  const lines = linesOn(s, doctor.id, date);
  const out: AwayPart[] = lines.filter((l) => l.kind === "leave").map((l) => ({ start: l.fromMin ?? 0, end: l.toMin ?? DAY, why: "leave" }));
  if (!usuallyOff(doctor, date, clinicId)) return out;
  // On a usual day off only the extra hours are open.
  let at = 0;
  const extra = lines.filter((l) => l.kind === "extra" && (!l.clinicId || l.clinicId === clinicId)).map((l) => [l.fromMin ?? 0, l.toMin ?? DAY]).sort((a, b) => a[0] - b[0]);
  for (const [from, to] of extra) {
    if (from > at) out.push({ start: at, end: from, why: "off" });
    at = Math.max(at, to);
  }
  if (at < DAY) out.push({ start: at, end: DAY, why: "off" });
  return out;
}

const hits = (parts: AwayPart[], start: number, minutes: number) => parts.find((p) => p.start < start + minutes && start < p.end);

/** The times away of every doctor at the clinics in view, for the lists of free times. */
export function awayTimes(s: Store, from: string, days: number): Busy[] {
  const out: Busy[] = [];
  for (const c of s.clinics)
    for (const d of doctorsHere(s, c.id)) {
      if (!Object.values(d.weeklyOff ?? {}).some((x) => x.length) && !s.leaves.some((l) => l.doctorId === d.id && l.toDate >= from)) continue;
      for (let i = 0; i < days; i++) {
        const date = isoDay(addDays(from, i));
        for (const p of awayOn(s, d, date, c.id)) out.push({ doctorId: d.id, clinicId: c.id, date, start: p.start, end: p.end, away: true });
      }
    }
  return out;
}

type Wanted = { clinicId: number; doctorId?: number; date: string; start: number; minutes: number };

/** Why this time can't be booked because of a doctor's leave, or null. */
export function awayProblem(s: Store, w: Wanted): string | null {
  if (w.doctorId) {
    const d = s.users.find((u) => u.id === w.doctorId);
    const part = d && hits(awayOn(s, d, w.date, w.clinicId), w.start, w.minutes);
    if (!d || !part) return null;
    const whole = part.start === 0 && part.end === DAY;
    return `${d.name} is ${part.why === "leave" ? "on leave" : "not in"} ${whole ? "that day" : "at that time"}. Choose another ${whole ? "day" : "time"}.`;
  }
  const doctors = doctorsHere(s, w.clinicId);
  return doctors.length && doctors.every((d) => hits(awayOn(s, d, w.date, w.clinicId), w.start, w.minutes)) ? "No doctor is in at that time. Choose another day." : null;
}

/** The same check for a patient's own doctor: reviews and sessions. */
export function awayForPatient(s: Store, patientId: number, date: string, time: string, minutes = 30): string | null {
  const p = s.patients.find((x) => x.id === patientId);
  return p ? awayProblem(s, { clinicId: p.clinicId, doctorId: p.doctorId, date, start: toMinutes(time), minutes }) : null;
}

/** For visits the app books by itself: this day, or the next one when the doctor is in. */
export function nextDayIn(s: Store, patientId: number, date: string, time: string, minutes = 30): string {
  for (let i = 0; i < 60; i++) {
    const d = isoDay(addDays(date, i));
    if (!awayForPatient(s, patientId, d, time, minutes)) return d;
  }
  return date;
}

export type Stranded = { key: string; doctorId: number; date: string; start: number; name: string; what: string; href: string };

/** Visits already booked for a time when their doctor is away. Someone has to move these. */
export function toMove(s: Store, doctorId?: number, today = isoDay()): Stranded[] {
  const out: Stranded[] = [];
  const doctors = new Map(s.users.filter((u) => u.role === "doctor" && (!doctorId || u.id === doctorId)).map((u) => [u.id, u]));
  const add = (x: Omit<Stranded, "doctorId">, docId: number | undefined, clinicId: number, minutes: number) => {
    const d = docId ? doctors.get(docId) : undefined;
    if (d && x.date >= today && hits(awayOn(s, d, x.date, clinicId), x.start, minutes)) out.push({ ...x, doctorId: d.id });
  };
  for (const a of s.appointments) {
    if (a.status !== "booked" && a.status !== "requested") continue;
    const at = new Date(a.scheduledAt);
    const date = isoDay(at);
    add({ key: `a${a.id}`, date, start: at.getHours() * 60 + at.getMinutes(), name: a.name, what: a.purpose === "video" ? "Video call" : "First visit", href: `/appointments?date=${date}` }, a.doctorId, a.clinicId, a.durationMin);
  }
  const patients = new Map(s.patients.filter((p) => p.status === "active").map((p) => [p.id, p]));
  for (const r of s.reviews) {
    const p = patients.get(r.patientId);
    if (p && r.status === "scheduled") add({ key: `r${r.id}`, date: r.dueDate, start: toMinutes(r.slot || "11:00"), name: p.name, what: r.label, href: `/patients/${p.id}/reviews` }, p.doctorId, p.clinicId, 30);
  }
  for (const x of s.treatmentSessions) {
    const p = patients.get(x.patientId);
    const at = new Date(x.scheduledAt);
    if (p && x.status === "scheduled") add({ key: `s${x.id}`, date: isoDay(at), start: at.getHours() * 60 + at.getMinutes(), name: p.name, what: `Session ${x.number}`, href: `/patients/${p.id}/sessions` }, p.doctorId, p.clinicId, 45);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
}

/** Lines that still matter, soonest first. */
export const comingLeave = (s: Store, doctorId: number, today = isoDay()): DoctorLeave[] =>
  s.leaves.filter((l) => l.doctorId === doctorId && l.toDate >= today).sort((a, b) => a.fromDate.localeCompare(b.fromDate));
