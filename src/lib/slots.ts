/** Free times for a visit. Pure, so the page and the booking panel agree. */

/** A time when a doctor is taken. No names: this is sent to the browser. */
export type Busy = { doctorId?: number; date: string; start: number; end: number; visitId?: number; /** Only this clinic is affected. */ clinicId?: number; /** The doctor is not in, rather than with someone. */ away?: boolean };
export type Clock = { today: string; minute: number };

export const STEP = 30;
/** Visits can be at any time. These parts of the day only keep the list of times short. */
export const PARTS = [
  { name: "Morning", from: 6 * 60, to: 12 * 60 },
  { name: "Afternoon", from: 12 * 60, to: 17 * 60 },
  { name: "Evening", from: 17 * 60, to: 21 * 60 },
  { name: "Night", from: 21 * 60, to: 24 * 60 },
];
export const DURATIONS = [15, 20, 30, 45, 60];

export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** 630 → "10:30 am" */
export const clockLabel = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")} ${m < 720 ? "am" : "pm"}`;

/** "16:30" as "4:30 pm". */
export const hmLabel = (t: string) => clockLabel(toMinutes(t));

type Ask = { busy: Busy[]; clinicId?: number; doctors: number[]; doctorId?: number; date: string; minutes: number; ignoreVisit?: number };

/** Whether the chosen doctor (or, with none chosen, at least one doctor) is free. */
export function isFree({ busy, clinicId, doctors, doctorId, date, minutes, ignoreVisit }: Ask, start: number) {
  const hits = busy.filter((b) => b.date === date && (b.clinicId === undefined || b.clinicId === clinicId) && (ignoreVisit === undefined || b.visitId !== ignoreVisit) && b.start < start + minutes && start < b.end);
  if (doctorId) return !hits.some((b) => b.doctorId === doctorId);
  const free = doctors.filter((d) => !hits.some((b) => b.doctorId === d)).length;
  // Visits without a doctor yet will each need one of the free doctors.
  return Math.max(free, doctors.length ? 0 : 1) > hits.filter((b) => !b.doctorId).length;
}

export function freeTimes(ask: Ask, now: Clock) {
  const out: number[] = [];
  if (ask.date < now.today) return out;
  for (let t = PARTS[0].from; t < PARTS[PARTS.length - 1].to; t += STEP) {
    if (ask.date === now.today && t <= now.minute) continue;
    if (isFree(ask, t)) out.push(t);
  }
  return out;
}

/** The chosen doctor, or every doctor, is away for the whole day. */
export function awayAllDay({ busy, clinicId, doctors, doctorId, date }: Pick<Ask, "busy" | "clinicId" | "doctors" | "doctorId" | "date">): boolean {
  const out = (d: number) => busy.some((b) => b.away && b.doctorId === d && b.date === date && b.start === 0 && b.end === 1440 && (b.clinicId === undefined || b.clinicId === clinicId));
  return doctorId ? out(doctorId) : doctors.length > 0 && doctors.every(out);
}
