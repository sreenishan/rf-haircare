import "server-only";
import type { Patient, Photo, PhotoView, Plan, Review, Store, TreatmentPackage } from "./types";
import { homeViews, requiredViews } from "./constants";
import { addDays, daysBetween, isoDay, pct } from "./utils";

/** Domain rules shared by the clinic screens, the dashboard and the patient app. */

export function patientById(s: Store, id: number): Patient | undefined {
  return s.patients.find((p) => p.id === id);
}

/** The baseline of each view: the first clinic photo taken of it. */
export function baselinePhotos(s: Store, p: Patient): Map<PhotoView, Photo> {
  const m = new Map<PhotoView, Photo>();
  const mine = s.photos.filter((ph) => ph.patientId === p.id && ph.source === "clinic").sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  for (const ph of mine) if (!m.has(ph.view)) m.set(ph.view, ph);
  return m;
}

export function baselineStatus(s: Store, p: Patient) {
  const need = requiredViews(p.pattern);
  const have = baselinePhotos(s, p);
  const missing = need.filter((v) => !have.has(v));
  return { need, have, missing, complete: missing.length === 0 };
}

export function activePlan(s: Store, patientId: number): Plan | undefined {
  return s.plans.filter((pl) => pl.patientId === patientId && pl.active).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

/** Doses due on a calendar day under a plan. */
export function dosesDue(plan: Plan, date: Date): { itemName: string; time: string; dose: string; kind: string }[] {
  const created = new Date(plan.createdAt);
  const out: { itemName: string; time: string; dose: string; kind: string }[] = [];
  for (const item of plan.items) {
    const dayN = daysBetween(created, date);
    if (dayN < 0 || dayN >= item.durationDays) continue;
    if (item.weekdays && !item.weekdays.includes(date.getDay())) continue;
    for (const time of item.times) out.push({ itemName: item.name, time, dose: item.dose, kind: item.kind });
  }
  return out.sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Adherence over the last `days` days (not counting today): share of due doses
 * the patient logged, and the number of days with at least 5 of 7 logged.
 */
export function adherence(s: Store, patientId: number, days = 28) {
  const plan = activePlan(s, patientId);
  if (!plan) return { due: 0, logged: 0, pct: 0, daysWithAll: 0 };
  const logs = s.doseLogs.filter((d) => d.patientId === patientId && d.planId === plan.id);
  const set = new Set(logs.map((l) => `${l.date}|${l.itemName}|${l.time}`));
  let due = 0;
  let logged = 0;
  let daysWithAll = 0;
  const today = new Date();
  for (let i = 1; i <= days; i++) {
    const d = addDays(today, -i);
    const list = dosesDue(plan, d);
    if (!list.length) continue;
    let dayLogged = 0;
    for (const x of list) {
      due++;
      if (set.has(`${isoDay(d)}|${x.itemName}|${x.time}`)) {
        logged++;
        dayLogged++;
      }
    }
    if (dayLogged === list.length) daysWithAll++;
  }
  return { due, logged, pct: pct(logged, due), daysWithAll };
}

/**
 * Days per week, over the patient's first 28 days, on which every due dose
 * was logged. "Logging doses 5+ days a week in month one" uses this.
 */
export function firstMonthLoggingDaysPerWeek(s: Store, p: Patient): number | null {
  if (!p.appActivatedAt) return null;
  const plan = s.plans.filter((pl) => pl.patientId === p.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  if (!plan) return null;
  const start = new Date(p.enrolledAt);
  const span = Math.min(28, daysBetween(start, new Date()));
  if (span < 7) return null;
  const logged = new Set(s.doseLogs.filter((d) => d.patientId === p.id).map((d) => `${d.date}|${d.itemName}|${d.time}`));
  let full = 0;
  for (let i = 0; i < span; i++) {
    const d = addDays(start, i);
    const due = dosesDue(plan, d);
    if (due.length && due.every((x) => logged.has(`${isoDay(d)}|${x.itemName}|${x.time}`))) full++;
  }
  return (full / span) * 7;
}

export function nextReview(s: Store, patientId: number): Review | undefined {
  return s.reviews
    .filter((r) => r.patientId === patientId && r.status === "scheduled")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

/** A scheduled review whose date has passed without being marked attended. */
export function isOverdue(r: Review): boolean {
  return r.status === "scheduled" && daysBetween(r.dueDate, new Date()) > 0;
}

/** Missed or overdue, and not yet rebooked: the patient has fallen off schedule. */
export function needsRebooking(r: Review): boolean {
  return !r.rebookedAs && (r.status === "missed" || isOverdue(r));
}

export function packagePaid(pkg: TreatmentPackage): number {
  return pkg.payments.reduce((a, p) => a + p.amount, 0);
}

export function packageSessionsDone(s: Store, pkgId: number): number {
  return s.treatmentSessions.filter((x) => x.packageId === pkgId && x.status === "done").length;
}

export function hasConsent(s: Store, patientId: number, purpose: "clinical_record" | "teaching" | "research"): boolean {
  return s.consents.some((c) => c.patientId === patientId && c.purpose === purpose && !c.revokedAt);
}

export function lastHomePhotoAt(s: Store, patientId: number): string | undefined {
  return s.photos
    .filter((p) => p.patientId === patientId && p.source === "home")
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0]?.takenAt;
}

export function homePhotoDue(s: Store, p: Patient): boolean {
  const last = lastHomePhotoAt(s, p.id) ?? p.enrolledAt;
  return daysBetween(last, new Date()) >= s.settings.homePhotoIntervalDays;
}

/** Today's doses of the active treatment, with the ones already ticked. */
export function todaysDoses(s: Store, patientId: number) {
  const plan = activePlan(s, patientId);
  const today = isoDay();
  return plan ? dosesDue(plan, new Date()).map((d) => ({ ...d, logged: s.doseLogs.some((l) => l.patientId === patientId && l.date === today && l.itemName === d.itemName && l.time === d.time) })) : [];
}

/** The photos the patient takes at home: which are still to do this time, and when the next set is due. */
export function homePhotoCycle(s: Store, p: Patient) {
  const start = addDays(new Date(), -s.settings.homePhotoIntervalDays).getTime();
  const views = homeViews(p.pattern);
  const done = views.filter((v) => s.photos.some((x) => x.patientId === p.id && x.source === "home" && x.view === v && new Date(x.takenAt).getTime() > start));
  const next = views.find((v) => !done.includes(v));
  return { views, done, next, nextDue: addDays(lastHomePhotoAt(s, p.id) ?? new Date(), s.settings.homePhotoIntervalDays), remind: Boolean(next) && (done.length > 0 || homePhotoDue(s, p)) };
}

/** Hair service metrics for the clinic dashboard (the plan's success metrics). */
export function dashboardMetrics(s: Store) {
  const live = s.patients.filter((p) => p.status !== "erased");
  const active = live.filter((p) => p.status === "active");

  const baselineComplete = live.filter((p) => baselineStatus(s, p).complete).length;

  const appActive = live.filter((p) => p.appActivatedAt).length;

  const firstMonth = live
    .map((p) => firstMonthLoggingDaysPerWeek(s, p))
    .filter((x): x is number => x !== null);
  const loggingFivePlus = firstMonth.filter((x) => x >= 5).length;

  const sixWeekDue = s.reviews.filter((r) => r.label.startsWith("6-week") && daysBetween(r.dueDate, new Date()) >= 0);
  const sixWeekOnTime = sixWeekDue.filter(
    (r) => r.status === "attended" && r.attendedAt && daysBetween(r.dueDate, r.attendedAt) <= 7
  ).length;

  const pastReviews = s.reviews.filter((r) => daysBetween(r.dueDate, new Date()) > 0);
  const reviewsOnTime = pastReviews.filter(
    (r) => r.status === "attended" && r.attendedAt && daysBetween(r.dueDate, r.attendedAt) <= 7
  ).length;

  const pkgs = s.packages.filter((p) => p.status !== "cancelled");
  const sessionsTotal = pkgs.reduce((a, p) => a + p.totalSessions, 0);
  const sessionsDone = pkgs.reduce((a, p) => a + packageSessionsDone(s, p.id), 0);

  const packageRevenue = s.packages.reduce((a, p) => a + packagePaid(p), 0);
  const productRevenue = s.orders
    .filter((o) => o.status === "collected")
    .reduce((a, o) => a + o.items.reduce((x, i) => x + i.qty * i.price, 0), 0);
  const outstanding = pkgs.filter((k) => patientById(s, k.patientId)?.status !== "erased").reduce((a, p) => a + Math.max(0, p.price - packagePaid(p)), 0);

  const missed = s.reviews.filter(needsRebooking);

  return {
    patients: live.length,
    active: active.length,
    baseline: { n: baselineComplete, d: live.length, pct: pct(baselineComplete, live.length) },
    app: { n: appActive, d: live.length, pct: pct(appActive, live.length) },
    logging: { n: loggingFivePlus, d: firstMonth.length, pct: pct(loggingFivePlus, firstMonth.length) },
    sixWeek: { n: sixWeekOnTime, d: sixWeekDue.length, pct: pct(sixWeekOnTime, sixWeekDue.length) },
    reviewsOnTime: { n: reviewsOnTime, d: pastReviews.length, pct: pct(reviewsOnTime, pastReviews.length) },
    packages: { n: sessionsDone, d: sessionsTotal, pct: pct(sessionsDone, sessionsTotal) },
    revenue: {
      packages: packageRevenue,
      products: productRevenue,
      total: packageRevenue + productRevenue,
      perPatient: live.length ? Math.round((packageRevenue + productRevenue) / live.length) : 0,
      outstanding,
    },
    missed,
  };
}

/** Weeks since enrolment, for labels such as "Week 9". */
export function weekOfCare(p: Patient): number {
  return Math.max(1, Math.floor(daysBetween(p.enrolledAt, new Date()) / 7) + 1);
}
