import "server-only";
import { needsFirstVisit } from "./first-visit";
import { dosesDue, hasConsent, isOverdue, lastHomePhotoAt, needsRebooking } from "./hair";
import { worksAt } from "./clinics";
import type { FollowUp, FollowUpCause, HairCheck, Patient, Plan, Store, User } from "./types";
import { addDays, daysBetween, fmtDateTime, fmtDay, isoDay } from "./utils";

/**
 * Who needs a call between visits, and why. The list only says "please check
 * this patient": it follows simple rules and never makes a medical decision.
 */

/** Days without a single dose before a patient counts as quiet. */
const QUIET_DAYS = 3;
/** Days after the due date before late home photos are followed up. */
const PHOTO_GRACE = 7;
/** Waiting longer than this is late. */
const LATE_DAYS = 2;

export type Reason = "doses" | "visit" | "photos" | "worse";
export type Group = "doctor" | "call" | "later" | "done";

export const CAUSE_LABEL: Record<FollowUpCause, string> = {
  forgot: "Forgot or busy",
  travel: "Travelling",
  side_effect: "Itching or side effect",
  no_change_seen: "Sees no change yet",
  cost: "Cost",
  other: "Something else",
};
export const FEELING_LABEL: Record<HairCheck["feeling"], string> = { better: "feels better", same: "feels the same", worse: "feels worse" };

type Signal = { reason: Reason; title: string; text: string; /** The day it began. */ from: string; /** The day it reached the list. */ since: string; reviewId?: number; sessionId?: number };

export type DayMark = "all" | "some" | "none" | "off";
export type JourneyDay = { date: string; mark: DayMark; events: { kind: "missed" | "worse" | "call" | "visit" | "photo" | "check"; text: string }[] };

export type FollowItem = {
  p: Patient;
  group: Group;
  reason: Reason;
  title: string;
  text: string;
  /** Everything else that is open for this patient. */
  also: { reason: Reason; title: string }[];
  /** What "Booked a visit" books: the missed review or session, or a new follow-up visit. */
  books: { label: string; reviewId?: number; sessionId?: number };
  waitingDays: number;
  late: boolean;
};

const dayOf = (at: string) => isoDay(new Date(at));
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** The dose logs of every patient, ready to look up. */
export function doseBook(s: Store) {
  const book = new Map<number, Set<string>>();
  for (const l of s.doseLogs) {
    let set = book.get(l.patientId);
    if (!set) book.set(l.patientId, (set = new Set()));
    set.add(`${l.date}|${l.itemName}|${l.time}`);
  }
  return book;
}
type Book = ReturnType<typeof doseBook>;

/** How many of a day's doses were ticked, under the treatment that ran on that day. */
function dosesOn(plans: Plan[], logged: Set<string> | undefined, day: Date) {
  const key = isoDay(day);
  const plan = plans.find((x) => dayOf(x.createdAt) <= key);
  const due = plan ? dosesDue(plan, day) : [];
  return { due: due.length, taken: due.filter((d) => logged?.has(`${key}|${d.itemName}|${d.time}`)).length };
}
const plansOf = (s: Store, id: number) => s.plans.filter((x) => x.patientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/** The last `days` days and today: doses, and what happened on each day. */
export function journeyOf(s: Store, p: Patient, book: Book, days: number): JourneyDay[] {
  const plans = plansOf(s, p.id);
  const logged = book.get(p.id);
  const appSince = p.appActivatedAt && dayOf(p.appActivatedAt);
  const first = isoDay(addDays(new Date(), -days));
  const happened = new Map<string, JourneyDay["events"]>();
  const add = (date: string, kind: JourneyDay["events"][number]["kind"], text: string) => {
    if (date < first) return;
    const list = happened.get(date) ?? [];
    if (!list.some((e) => e.text === text)) list.push({ kind, text });
    happened.set(date, list);
  };
  const mine = <T extends { patientId: number }>(rows: T[]) => rows.filter((x) => x.patientId === p.id);

  for (const x of mine(s.reviews)) {
    if (x.status === "attended") add(x.attendedAt ? dayOf(x.attendedAt) : x.dueDate, "visit", `Came to the ${x.label}`);
    else if (x.status === "missed" || isOverdue(x)) add(x.dueDate, "missed", `Did not come to the ${x.label}`);
  }
  for (const x of mine(s.treatmentSessions)) {
    const name = `${s.packages.find((k) => k.id === x.packageId)?.sessionType ?? "Treatment"} session ${x.number}`;
    if (x.status === "done") add(dayOf(x.doneAt ?? x.scheduledAt), "visit", `${name} done`);
    else if (x.status === "missed") add(dayOf(x.scheduledAt), "missed", `Did not come to ${name}`);
  }
  for (const x of mine(s.caseSheets)) add(x.visitDate, "visit", "Examined by the doctor");
  for (const x of mine(s.photos)) if (x.source === "home") add(dayOf(x.takenAt), "photo", "Sent home photos");
  for (const x of mine(s.hairChecks)) add(dayOf(x.at), x.feeling === "worse" ? "worse" : "check", `Weekly check: ${FEELING_LABEL[x.feeling]}${x.note ? `, "${x.note}"` : ""}`);
  for (const f of mine(s.followUps)) add(dayOf(f.at), "call", followUpText(f));

  return Array.from({ length: days + 1 }, (_, i) => {
    const d = addDays(new Date(), i - days);
    const date = isoDay(d);
    const { due, taken } = appSince && date >= appSince ? dosesOn(plans, logged, d) : { due: 0, taken: 0 };
    return { date, mark: !due ? "off" : taken >= due ? "all" : taken ? "some" : "none", events: happened.get(date) ?? [] };
  });
}

/** One call or answer in plain words. */
export function followUpText(f: FollowUp): string {
  const said = {
    promised: "will carry on",
    visit: f.nextAt ? "a visit was booked" : "booked",
    no_answer: "no answer",
    ask_doctor: "asked the doctor",
    no_change: "treatment stays the same",
    book_visit: "wants to see the patient",
    doctor_called: "spoke to the patient",
  }[f.result];
  const who = f.result === "no_change" || f.result === "book_visit" || f.result === "doctor_called" ? f.by : `${f.by} called`;
  return `${who}: ${said}${f.cause ? ` (${CAUSE_LABEL[f.cause].toLowerCase()})` : ""}${f.note ? `. ${f.note}` : ""}`;
}

/** Everything that says "please check this patient", most important first. */
function signalsOf(s: Store, p: Patient, book: Book): Signal[] {
  const out: Signal[] = [];
  const now = new Date();
  const today = isoDay(now);

  const missed = s.reviews.filter((r) => r.patientId === p.id && needsRebooking(r)).sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
  if (missed) out.push({ reason: "visit", title: `Missed the ${missed.label}`, text: `It was on ${fmtDay(missed.dueDate)}. No new date is booked.`, from: missed.dueDate, since: isoDay(addDays(missed.dueDate, 1)), reviewId: missed.id });
  const session = s.treatmentSessions
    .filter((x) => x.patientId === p.id && (x.status === "missed" || (x.status === "scheduled" && dayOf(x.scheduledAt) < today)))
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))[0];
  if (session) {
    const name = `${s.packages.find((k) => k.id === session.packageId)?.sessionType ?? "treatment"} session ${session.number}`;
    const day = dayOf(session.scheduledAt);
    out.push({
      reason: "visit",
      title: session.status === "missed" ? `Missed ${name}` : `${name} was not marked as done`,
      text: `It was on ${fmtDay(day)}.`,
      from: day,
      since: isoDay(addDays(day, 1)),
      sessionId: session.id,
    });
  }

  if (p.appActivatedAt) {
    const plans = plansOf(s, p.id);
    const logged = book.get(p.id);
    const start = dayOf(p.appActivatedAt);
    // Days that had doses, newest first. Today is still open.
    const past: { date: string; due: number; taken: number }[] = [];
    if (plans[0]?.active)
      for (let i = 1; i <= 28; i++) {
        const d = addDays(now, -i);
        if (isoDay(d) < start) break;
        const x = dosesOn(plans, logged, d);
        if (x.due) past.push({ date: isoDay(d), ...x });
      }
    const tookToday = plans[0] && dosesOn(plans, logged, now).taken > 0;
    const lastTaken = past.findIndex((x) => x.taken > 0);
    const quiet = tookToday ? 0 : lastTaken < 0 ? past.length : lastTaken;
    if (quiet >= QUIET_DAYS) {
      const from = past[quiet - 1].date;
      out.push({
        reason: "doses",
        title: lastTaken < 0 && past.length < 28 ? "Has not ticked any dose yet" : `No doses for ${plural(quiet, "day")}`,
        text: lastTaken < 0 ? "The app is set up, but nothing is ticked." : `The last dose was on ${fmtDay(past[lastTaken].date)}.`,
        from,
        since: isoDay(addDays(from, QUIET_DAYS)),
      });
    } else {
      const week = past.slice(0, 7);
      const before = past.slice(7, 21);
      const took = (rows: typeof past) => rows.filter((x) => x.taken > 0).length;
      if (week.length === 7 && before.length === 14 && took(week) <= 3 && took(before) >= 10)
        out.push({ reason: "doses", title: `Doses down to ${plural(took(week), "day")} a week`, text: `Before that it was ${Math.round(took(before) / 2)} days a week.`, from: week[6].date, since: today });
    }

    const every = s.settings.homePhotoIntervalDays;
    const last = lastHomePhotoAt(s, p.id) ?? p.enrolledAt;
    const late = daysBetween(last, now) - every;
    if (late >= PHOTO_GRACE && hasConsent(s, p.id, "clinical_record")) {
      const due = isoDay(addDays(last, every));
      out.push({ reason: "photos", title: `Home photos ${plural(late, "day")} late`, text: `They were due on ${fmtDay(due)}.`, from: due, since: isoDay(addDays(due, PHOTO_GRACE)) });
    }
  }
  return out;
}

const RANK: Record<Group, number> = { doctor: 0, call: 1, later: 2, done: 3 };
const ANSWERS: FollowUp["result"][] = ["no_change", "book_visit", "doctor_called"];

function itemOf(s: Store, p: Patient, book: Book): FollowItem | undefined {
  const now = new Date();
  const today = isoDay(now);
  const signals = signalsOf(s, p, book);
  const log = s.followUps.filter((f) => f.patientId === p.id);
  const last = log.at(-1);
  const answered = log.filter((f) => ANSWERS.includes(f.result)).at(-1);
  const check = s.hairChecks.filter((c) => c.patientId === p.id).at(-1);
  const visit = signals.find((x) => x.reviewId || x.sessionId);
  const books = visit ? { label: visit.reviewId ? s.reviews.find((r) => r.id === visit.reviewId)!.label : visit.title.replace(/^Missed | was not marked as done$/g, ""), reviewId: visit.reviewId, sessionId: visit.sessionId } : { label: "Follow-up visit" };
  const make = (group: Group, x: { reason: Reason; title: string; text: string }, since: string): FollowItem => {
    const waitingDays = Math.max(0, daysBetween(since, today));
    const also = signals.filter((y) => y.title !== x.title).map(({ reason, title }) => ({ reason, title }));
    return { p, group, reason: x.reason, title: x.title, text: x.text, also, books, waitingDays, late: (group === "doctor" || group === "call") && waitingDays > LATE_DAYS };
  };
  const reason = signals[0]?.reason ?? "doses";

  // Questions for the doctor stay until a doctor has answered.
  const asked = log.filter((f) => f.result === "ask_doctor" && (!answered || f.id > answered.id)).at(-1);
  const worse = check?.feeling === "worse" && daysBetween(check.at, now) <= 28 && (!answered || check.at > answered.at) ? check : undefined;
  if (asked && (!worse || asked.at > worse.at))
    return make("doctor", { reason: asked.cause === "side_effect" ? "worse" : reason, title: asked.note || "Has a question for the doctor", text: `${asked.by} asked on ${fmtDateTime(asked.at)}${asked.cause ? `. Reason: ${CAUSE_LABEL[asked.cause].toLowerCase()}` : ""}.` }, dayOf(asked.at));
  if (worse) return make("doctor", { reason: "worse", title: "Hair or scalp feels worse", text: worse.note ? `"${worse.note}" Sent in the app on ${fmtDay(worse.at)}.` : `Sent in the app on ${fmtDay(worse.at)}.` }, dayOf(worse.at));

  const waits = Boolean(last?.nextAt && new Date(last.nextAt) > now);
  // A visit the doctor asked for stays until it is booked.
  const wanted = answered?.result === "book_visit" && !log.some((f) => f.id > answered.id && f.result === "visit") ? answered : undefined;
  if (wanted && !(waits && last!.id > wanted.id))
    return make("call", { reason: "visit", title: `${wanted.by} wants to see the patient`, text: wanted.note || "Call and book a visit." }, dayOf(last!.id > wanted.id ? last!.nextAt ?? last!.at : wanted.at));

  // While the list waits, only something that began after the last call brings the patient back.
  const open = waits ? signals.filter((x) => x.from > dayOf(last!.at)) : signals;
  if (open.length) {
    const retry = !waits && last?.result === "no_answer" && last.nextAt;
    return make("call", retry ? { ...open[0], text: `No answer on ${fmtDay(last.at)}. Call again now.` } : open[0], retry ? dayOf(last.nextAt!) : open[0].since);
  }
  if (!last) return undefined;
  if (waits && last.result === "no_answer") return make("later", { reason, title: signals[0]?.title ?? (wanted ? `${wanted.by} wants to see the patient` : "No answer"), text: `No answer. Call again on ${fmtDateTime(last.nextAt)}.` }, today);
  if (daysBetween(last.at, now) > 7) return undefined;
  const when = last.nextAt ? fmtDay(last.nextAt) : "";
  if (last.result === "visit") return make("done", { reason, title: "Visit booked", text: last.note || "Shown under Reviews and Sessions." }, today);
  if (last.result === "no_change" || last.result === "doctor_called") return make("done", { reason, title: last.result === "no_change" ? "Doctor checked: no change" : "Doctor spoke to the patient", text: last.note || `Answered by ${last.by}.` }, today);
  return signals.length
    ? make("done", { reason, title: "Promised to carry on", text: `The list checks again on ${when}.` }, today)
    : make("done", { reason, title: "Back on track", text: `Followed up on ${fmtDay(last.at)}.` }, today);
}

type Viewer = Pick<User, "id" | "role">;

/** The list for this person: a doctor sees their own patients, staff and the owner see all. */
export function followUps(s: Store, user: Viewer, book: Book = doseBook(s)): FollowItem[] {
  return s.patients
    .filter((p) => p.status === "active" && (user.role !== "doctor" || p.doctorId === user.id) && !needsFirstVisit(s, p))
    .map((p) => itemOf(s, p, book))
    .filter((x) => x !== undefined)
    .sort((a, b) => RANK[a.group] - RANK[b.group] || Number(a.reason === "photos") - Number(b.reason === "photos") || b.waitingDays - a.waitingDays || a.p.name.localeCompare(b.p.name));
}

/** The one patient, for the person who saves a call. */
export function followUpFor(s: Store, p: Patient) {
  return itemOf(s, p, doseBook(s));
}

/** The number beside "Follow-ups" in the menu. */
export function followUpCount(items: FollowItem[], role: User["role"]) {
  return items.filter((x) => (role === "doctor" ? x.group === "doctor" : role === "staff" ? x.group === "call" : x.group === "doctor" || x.group === "call")).length;
}

/** For the owner: who followed up this month, and how many patients came back. */
export function followUpTeam(s: Store, items: FollowItem[]) {
  const now = new Date();
  const month = isoDay(now).slice(0, 7);
  const weekAgo = addDays(now, -7).toISOString();
  const calls = s.followUps.filter((f) => dayOf(f.at).startsWith(month));

  const firstCall = new Map<number, string>();
  for (const f of calls) if (!firstCall.has(f.patientId)) firstCall.set(f.patientId, f.at);
  const cameBack = [...firstCall].filter(
    ([id, at]) =>
      s.doseLogs.some((l) => l.patientId === id && l.loggedAt > at) ||
      s.photos.some((x) => x.patientId === id && x.source === "home" && x.takenAt > at) ||
      s.reviews.some((r) => r.patientId === id && r.attendedAt && r.attendedAt > at) ||
      s.treatmentSessions.some((x) => x.patientId === id && x.doneAt && x.doneAt > at)
  ).length;

  const causes = (Object.keys(CAUSE_LABEL) as FollowUpCause[])
    .map((c) => ({ label: CAUSE_LABEL[c], n: new Set(calls.filter((f) => f.cause === c).map((f) => f.patientId)).size }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n);

  const people = s.users
    .filter((u) => (u.role === "doctor" || u.role === "staff") && s.clinics.some((c) => worksAt(u, c.id)))
    .map((u) => ({
      user: u,
      waiting: u.role === "doctor" ? items.filter((x) => x.group === "doctor" && x.p.doctorId === u.id).length : undefined,
      late: u.role === "doctor" ? items.filter((x) => x.group === "doctor" && x.late && x.p.doctorId === u.id).length : undefined,
      week: s.followUps.filter((f) => f.byId === u.id && f.at >= weekAgo).length,
      month: calls.filter((f) => f.byId === u.id).length,
    }))
    .filter((x) => x.user.active || x.month > 0);

  return { followed: firstCall.size, cameBack, causes, people };
}
