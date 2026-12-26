import "server-only";
import { baselineStatus, needsRebooking, packagePaid, patientById } from "./hair";
import { cancelAlerts, visitName, visitRequests } from "./first-visit";
import { TOPIC, openQuestions } from "./questions";
import { followUps } from "./followups";
import { progressPair } from "./patient-care";
import { AHEAD, awayTimes } from "./leave";
import { toMinutes, type Busy } from "./slots";
import type { Patient, Photo, Store, User } from "./types";
import { VIEW_LABEL } from "./constants";
import { daysBetween, fmtDateTime, inr, isoDay } from "./utils";

/** What the dashboard shows: today's people, the jobs waiting, one photo pair and the money by month. */

export type DayEvent = {
  key: string;
  clinicId: number;
  kind: "visit" | "review" | "session";
  name: string;
  detail: string;
  /** Minutes after midnight; null when no time was set. */
  start: number | null;
  minutes: number;
  state: "later" | "here" | "done" | "missed";
  doctorId?: number;
  patientId?: number;
  href: string;
};

type Viewer = Pick<User, "id" | "role">;
const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** A doctor sees their own patients; the owner, or no viewer, sees the whole clinic. */
const seenBy = (user: Viewer | null) => (doctorId?: number) => user?.role !== "doctor" || doctorId === user.id;

export function dayEvents(s: Store, user: Viewer | null, today = isoDay(), withCancelled = false): DayEvent[] {
  const mine = seenBy(user);
  const out: DayEvent[] = [];

  for (const a of s.appointments) {
    const at = new Date(a.scheduledAt);
    if (isoDay(at) !== today || (a.status === "cancelled" && !withCancelled)) continue;
    if (a.doctorId && !mine(a.doctorId)) continue;
    out.push({
      key: `a${a.id}`,
      clinicId: a.clinicId,
      kind: "visit",
      name: a.name,
      detail: a.status === "requested" ? "Not accepted yet" : a.mode === "online" ? `${visitName(a)}${a.concern ? `: ${a.concern}` : ""}` : a.concern || "First visit",
      start: minutesOf(at),
      minutes: a.durationMin,
      state: a.status === "enrolled" ? "done" : a.status === "arrived" ? "here" : a.status === "no_show" || a.status === "cancelled" ? "missed" : "later",
      doctorId: a.doctorId,
      patientId: a.patientId,
      href: a.patientId ? `/patients/${a.patientId}` : "/appointments",
    });
  }
  for (const r of s.reviews) {
    if (r.dueDate !== today) continue;
    const p = patientById(s, r.patientId);
    if (!p || p.status === "erased" || !mine(p.doctorId)) continue;
    const slot = /^(\d{1,2}):(\d{2})/.exec(r.slot ?? "");
    out.push({
      key: `r${r.id}`,
      clinicId: p.clinicId,
      kind: "review",
      name: p.name,
      detail: r.mode === "online" ? `${r.label}, online` : r.label,
      start: slot ? Number(slot[1]) * 60 + Number(slot[2]) : null,
      minutes: 30,
      state: r.status === "attended" ? "done" : r.status === "missed" ? "missed" : "later",
      doctorId: p.doctorId,
      patientId: p.id,
      href: `/patients/${p.id}/reviews`,
    });
  }
  for (const x of s.treatmentSessions) {
    const at = new Date(x.scheduledAt);
    if (isoDay(at) !== today || x.status === "cancelled") continue;
    const p = patientById(s, x.patientId);
    const pkg = s.packages.find((k) => k.id === x.packageId);
    if (!p || !pkg || p.status === "erased" || !mine(p.doctorId)) continue;
    out.push({
      key: `s${x.id}`,
      clinicId: p.clinicId,
      kind: "session",
      name: p.name,
      detail: `${pkg.sessionType}, ${x.number} of ${pkg.totalSessions}`,
      start: minutesOf(at),
      minutes: 45,
      state: x.status === "done" ? "done" : x.status === "missed" ? "missed" : "later",
      doctorId: p.doctorId,
      patientId: p.id,
      href: `/patients/${p.id}/sessions`,
    });
  }
  return out.sort((a, b) => (a.start ?? -1) - (b.start ?? -1));
}

/**
 * When each doctor is taken from `from` on: first visits, reviews with a time, sessions, and leave.
 * Looks at every clinic, because a doctor can't be at two of them at once.
 */
export function busyTimes(view: Store, from: string, days = AHEAD): Busy[] {
  const s = view.all ?? view;
  const out: Busy[] = awayTimes(view, from, days);
  const doctorOf = new Map(s.patients.map((p) => [p.id, p.doctorId]));
  const add = (date: string, start: number, minutes: number, doctorId?: number, visitId?: number, clinicId?: number) => {
    if (date >= from) out.push({ date, start, end: start + minutes, doctorId, visitId, clinicId });
  };
  for (const a of s.appointments) {
    const at = new Date(a.scheduledAt);
    // A requested time is held until the clinic answers.
    if (a.status === "requested" || a.status === "booked" || a.status === "arrived") add(isoDay(at), minutesOf(at), a.durationMin, a.doctorId, a.id, a.doctorId ? undefined : a.clinicId);
  }
  for (const r of s.reviews) {
    if (r.status === "scheduled" && r.slot && doctorOf.has(r.patientId)) add(r.dueDate, toMinutes(r.slot), 30, doctorOf.get(r.patientId));
  }
  for (const x of s.treatmentSessions) {
    const at = new Date(x.scheduledAt);
    if (x.status === "scheduled" && doctorOf.has(x.patientId)) add(isoDay(at), minutesOf(at), 45, doctorOf.get(x.patientId));
  }
  return out;
}

/** Missed or overdue reviews of active patients this user looks after. */
export function missedReviews(s: Store, user: Viewer) {
  const mine = seenBy(user);
  return s.reviews
    .filter(needsRebooking)
    .map((r) => ({ r, p: patientById(s, r.patientId) }))
    .filter((x): x is { r: (typeof x)["r"]; p: Patient } => x.p?.status === "active" && mine(x.p.doctorId))
    .sort((a, b) => b.r.dueDate.localeCompare(a.r.dueDate));
}

/** Home photos that came in after the doctor last saw this patient's progress. */
function newHomePhotos(s: Store, p: Patient): Photo[] {
  const seen = [
    ...s.releases.filter((x) => x.patientId === p.id).map((x) => x.releasedAt),
    ...s.reviews.filter((x) => x.patientId === p.id && x.attendedAt).map((x) => x.attendedAt!),
    ...s.photos.filter((x) => x.patientId === p.id && x.source === "clinic").map((x) => x.takenAt),
  ].sort().at(-1);
  return s.photos.filter((x) => x.patientId === p.id && x.source === "home" && (!seen || x.takenAt > seen));
}

export type Job = {
  key: string;
  icon: "question" | "follow" | "online" | "missed" | "camera" | "photos" | "money" | "demo" | "referral" | "privacy";
  title: string;
  detail: string;
  action: string;
  href: string;
};

const ago = (d: string) => {
  const n = daysBetween(d, new Date());
  return n <= 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
};
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;

export function jobs(s: Store, user: Viewer, waiting: { demos: number }): Job[] {
  const out: Job[] = [];
  const mine = seenBy(user);
  const active = s.patients.filter((p) => p.status === "active" && mine(p.doctorId));

  const asked = visitRequests(s, user);
  if (asked.length)
    out.push({
      key: "online",
      icon: "online",
      title: asked.length === 1 ? `${asked[0].name} asked for a visit online` : `${asked.length} people asked for a visit online`,
      detail: asked.length === 1 ? `${fmtDateTime(asked[0].scheduledAt)}, waiting for your answer` : "Waiting for your answer",
      action: "Answer",
      href: "/appointments",
    });
  for (const a of cancelAlerts(s, user))
    out.push({ key: `c${a.id}`, icon: "missed", title: `${a.name} cancelled a visit`, detail: `It was ${fmtDateTime(a.scheduledAt)}`, action: "Open", href: "/appointments" });
  if (user.role === "owner") {
    const erasures = s.erasureRequests.filter((e) => e.status === "pending").length;
    if (erasures)
      out.push({ key: "erasures", icon: "privacy", title: `${many(erasures, "patient", "patients")} asked to erase their data`, detail: "Waiting for your decision", action: "Review", href: "/compliance" });
    if (waiting.demos)
      out.push({ key: "demos", icon: "demo", title: `${many(waiting.demos, "clinic", "clinics")} asked for a demo`, detail: "Not contacted yet", action: "Open", href: "/demo-requests" });
  }
  if (user.role === "doctor")
    for (const { x, p } of openQuestions(s, user))
      out.push({ key: `q${x.id}`, icon: "question", title: `${p.name} asks: ${TOPIC[x.topic]}`, detail: x.photos.length ? `Sent ${many(x.photos.length, "photo", "photos")}` : "Sent without photos", action: "Answer", href: `/questions?open=${x.id}` });
  const follow = followUps(s, user);
  if (user.role === "doctor")
    for (const x of follow.filter((f) => f.group === "doctor"))
      out.push({ key: `f${x.p.id}`, icon: "follow", title: `${x.p.name}: ${x.title}`, detail: x.text, action: "Answer", href: `/followups?open=${x.p.id}` });
  else {
    const late = follow.filter((f) => f.late).length;
    if (late) out.push({ key: "follow", icon: "follow", title: `${many(late, "follow-up has", "follow-ups have")} waited more than 2 days`, detail: "Patients who went quiet or missed a visit", action: "Open", href: "/followups?view=patients" });
  }
  for (const { r, p } of missedReviews(s, user))
    out.push({ key: `m${r.id}`, icon: "missed", title: `${p.name} missed the ${r.label}`, detail: `Was due ${ago(r.dueDate)}`, action: "Rebook", href: `/patients/${p.id}/reviews` });

  if (user.role === "doctor") {
    for (const p of active) {
      const n = newHomePhotos(s, p).length;
      if (n) out.push({ key: `h${p.id}`, icon: "photos", title: `${p.name} sent ${many(n, "home photo", "home photos")}`, detail: "Compare with the first photos", action: "Compare", href: `/patients/${p.id}/photos/compare` });
    }
    for (const p of active) {
      const { missing } = baselineStatus(s, p);
      if (missing.length)
        out.push({ key: `b${p.id}`, icon: "camera", title: `${p.name} has ${many(missing.length, "first photo", "first photos")} missing`, detail: missing.map((v) => VIEW_LABEL[v]).join(", "), action: "Take photos", href: `/patients/${p.id}/photos/capture?view=${missing[0]}` });
    }
  } else {
    for (const k of s.packages) {
      const due = k.price - packagePaid(k);
      const p = patientById(s, k.patientId);
      if (k.status !== "cancelled" && due > 0 && p && p.status !== "erased")
        out.push({ key: `p${k.id}`, icon: "money", title: `${p.name} still owes ${inr(due)}`, detail: k.name, action: "Billing", href: "/billing" });
    }
  }
  const referrals = s.skinReferrals.filter((r) => r.status === "pending").length;
  if (referrals)
    out.push({ key: "referrals", icon: "referral", title: `${many(referrals, "Skin patient has", "Skin patients have")} hair concerns`, detail: "Waiting to be offered the hair service", action: "Open", href: "/patients/referrals" });
  return out;
}

/** First and latest photo of the same view, for the next patient today or else the newest pair. */
export function photoPair(s: Store, user: Viewer, events: DayEvent[]) {
  const mine = seenBy(user);
  const pairOf = (p: Patient) => {
    const pair = progressPair(s, p);
    return pair && { patient: p, ...pair };
  };
  for (const e of events) {
    if (e.state === "done" || e.state === "missed" || !e.patientId) continue;
    const p = patientById(s, e.patientId);
    const pair = p && pairOf(p);
    if (pair) return { ...pair, today: true };
  }
  const newest = s.patients
    .filter((p) => p.status === "active" && mine(p.doctorId))
    .map(pairOf)
    .filter((x) => x !== undefined)
    .sort((a, b) => b.after.takenAt.localeCompare(a.after.takenAt))[0];
  return newest && { ...newest, today: false };
}

/** Package payments and collected product orders, for the last six months. */
export function moneyByMonth(s: Store) {
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { key: isoDay(d).slice(0, 7), short: d.toLocaleDateString("en-IN", { month: "short" }), long: d.toLocaleDateString("en-IN", { month: "long" }), total: 0 };
  });
  const add = (at: string, amount: number) => {
    const m = months.find((x) => x.key === isoDay(new Date(at)).slice(0, 7));
    if (m) m.total += amount;
  };
  for (const k of s.packages) for (const p of k.payments) add(p.paidAt, p.amount);
  for (const o of s.orders) if (o.status === "collected") add(o.createdAt, o.items.reduce((a, i) => a + i.qty * i.price, 0));
  return months;
}
