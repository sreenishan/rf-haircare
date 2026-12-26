import "server-only";
import { dayEvents } from "./day";
import { visitName } from "./first-visit";
import { patientById } from "./hair";
import type { QueueEntry, Store, User } from "./types";
import { addDays, isoDay } from "./utils";

/** Who is at the clinic, how long they have waited, and who comes next. Video calls are not in it. */

export type Stage = "coming" | "waiting" | "with" | "done";

export type QueuePerson = {
  ref: string;
  clinicId: number;
  stage: Stage;
  name: string;
  detail: string;
  /** Booked time in minutes after midnight; null when none was set. */
  due: number | null;
  walkIn: boolean;
  doctorId?: number;
  patientId?: number;
  arrivedAt?: string;
  /** Minutes from arriving to being called in, or until now. */
  waited?: number;
  /** Minutes since they were called in. */
  inside?: number;
  /** A first visit ends when the person becomes a patient, so it has no "Finish". */
  appointmentId?: number;
};

type Viewer = Pick<User, "id" | "role">;

/** Someone who came shortly before midnight stays in the queue. */
const STILL_HERE_MS = 12 * 3_600_000;

const since = (from: string, to: number) => Math.max(0, Math.floor((to - new Date(from).getTime()) / 60_000));

/** The newest queue line for this visit that is still about today. */
export function queueLine(s: Store, ref: string, now = new Date()): QueueEntry | undefined {
  return s.queue.filter((x) => x.ref === ref && isCurrent(x, now)).at(-1);
}

const isCurrent = (x: QueueEntry, now: Date) =>
  isoDay(new Date(x.arrivedAt)) === isoDay(now) || (!x.doneAt && now.getTime() - new Date(x.arrivedAt).getTime() < STILL_HERE_MS);

export function queueToday(s: Store, user: Viewer | null, now = new Date()): QueuePerson[] {
  const t = now.getTime();
  const out: QueuePerson[] = [];
  const add = (p: Omit<QueuePerson, "stage" | "arrivedAt" | "waited" | "inside">, at: { arrived?: string; called?: string; done: boolean }) => {
    const stage: Stage = at.done ? "done" : !at.arrived ? "coming" : at.called ? "with" : "waiting";
    out.push({
      ...p,
      stage,
      arrivedAt: at.arrived,
      waited: at.arrived && (at.called || !at.done) ? since(at.arrived, at.called ? new Date(at.called).getTime() : t) : undefined,
      inside: at.called && !at.done ? since(at.called, t) : undefined,
    });
  };

  const today = isoDay(now);
  for (const day of [isoDay(addDays(now, -1)), today]) {
    for (const e of dayEvents(s, user, day)) {
      if (e.state === "missed") continue;
      const id = Number(e.key.slice(1));
      const line = queueLine(s, e.key, now);
      const who = { ref: e.key, clinicId: e.clinicId, name: e.name, due: e.start, walkIn: false, doctorId: e.doctorId, patientId: e.patientId };
      if (e.kind === "visit") {
        const a = s.appointments.find((x) => x.id === id)!;
        if (a.mode === "online" || a.status === "requested") continue;
        const here = a.status === "arrived" && a.arrivedAt && t - new Date(a.arrivedAt).getTime() < STILL_HERE_MS;
        if (day !== today && !here) continue;
        const called = line?.calledAt && a.arrivedAt && line.calledAt >= a.arrivedAt ? line.calledAt : undefined;
        add({ ...who, detail: a.concern || visitName(a), appointmentId: a.id }, { arrived: a.arrivedAt, called, done: a.status === "enrolled" });
      } else {
        if (e.kind === "review" && s.reviews.find((x) => x.id === id)!.mode === "online") continue;
        const done = Boolean(line?.doneAt) || e.state === "done";
        if (day !== today && (!line || done)) continue;
        add({ ...who, detail: e.detail }, { arrived: line?.arrivedAt, called: line?.calledAt, done });
      }
    }
  }
  for (const x of s.queue) {
    if (!x.ref.startsWith("w") || !isCurrent(x, now)) continue;
    const p = x.patientId ? patientById(s, x.patientId) : undefined;
    const doctorId = x.doctorId ?? p?.doctorId;
    if (!p || p.status === "erased" || (user?.role === "doctor" && doctorId !== user.id)) continue;
    add({ ref: x.ref, clinicId: x.clinicId, name: p.name, detail: x.reason || "Came without a booking", due: null, walkIn: true, doctorId, patientId: p.id }, { arrived: x.arrivedAt, called: x.calledAt, done: Boolean(x.doneAt) });
  }
  // First come, first seen. People not here yet follow their booked time.
  return out.sort((a, b) => (a.arrivedAt && b.arrivedAt ? a.arrivedAt.localeCompare(b.arrivedAt) : (a.due ?? -1) - (b.due ?? -1)));
}
