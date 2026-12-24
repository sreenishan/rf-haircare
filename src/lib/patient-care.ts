import "server-only";
import type { Patient, Photo, Store, User } from "./types";
import { CAN } from "./access";
import { baselinePhotos, baselineStatus, needsRebooking, nextReview } from "./hair";
import { needsFirstVisit, openVisit } from "./first-visit";
import { fmtDateTime, fmtDay, isoDay } from "./utils";

/** What the patient list and the record say about each patient, in plain words. */

export const PROBLEM: Record<Patient["pattern"], string> = {
  male: "Male pattern hair loss",
  female: "Female pattern hair loss",
  patchy: "Patchy hair loss",
};

export type Need = "today" | "missed" | "photos" | "app";
export const NEED_LABEL: Record<Need, string> = { today: "Today", missed: "Missed review", photos: "Photos missing", app: "App not set up" };
export const NEEDS = Object.keys(NEED_LABEL) as Need[];

/** `needs` holds everything open, most urgent first; `line` is what comes next. */
export function careState(s: Store, p: Patient): { needs: Need[]; line: string; newcomer: boolean } {
  const newcomer = needsFirstVisit(s, p);
  if (p.status !== "active") return { needs: [], line: p.status === "completed" ? "Treatment completed" : "Treatment stopped", newcomer };
  if (newcomer) {
    const visit = openVisit(s, p.id);
    return { needs: [], line: visit ? `First visit, ${fmtDateTime(visit.scheduledAt)}` : "First visit not booked", newcomer };
  }
  const today = isoDay();
  const reviews = s.reviews.filter((r) => r.patientId === p.id);
  const due = reviews.find((r) => r.status === "scheduled" && r.dueDate === today);
  const missed = reviews.filter(needsRebooking).sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
  const { missing } = baselineStatus(s, p);
  const next = nextReview(s, p.id);
  const needs: Need[] = [];
  if (due) needs.push("today");
  if (missed) needs.push("missed");
  if (missing.length) needs.push("photos");
  if (!p.appActivatedAt) needs.push("app");
  const line = due
    ? `${due.label} today${due.slot ? `, ${due.slot}` : ""}`
    : missed
      ? `Missed the ${missed.label}`
      : next
        ? `${next.label}, ${fmtDay(next.dueDate).replace(" ", "\u00a0")}`
        : "No review booked";
  return { needs, line, newcomer };
}

/** The button on the record: the most urgent thing this person may do. */
export function careAction(s: Store, p: Patient, user: Pick<User, "role">): { label: string; href?: string } | undefined {
  const { needs, newcomer } = careState(s, p);
  const can = (roles: User["role"][]) => roles.includes(user.role);
  if (newcomer) {
    const visit = openVisit(s, p.id);
    return visit && can(CAN.appointments) ? { label: "Open the visit", href: `/appointments?date=${isoDay(new Date(visit.scheduledAt))}` } : undefined;
  }
  for (const need of needs) {
    if (need === "today" && can(CAN.clinicalWrite)) return { label: "Start review", href: `/patients/${p.id}/case-sheet` };
    if (need === "today" && can(CAN.reviews)) return { label: "Open the review", href: `/patients/${p.id}/reviews` };
    if (need === "missed" && can(CAN.reviews)) return { label: "Rebook", href: `/patients/${p.id}/reviews` };
    if (need === "photos" && can(CAN.photos)) return { label: "Take photos", href: `/patients/${p.id}/photos/capture?view=${baselineStatus(s, p).missing[0]}` };
    // No address: this one shows the QR code.
    if (need === "app" && can(CAN.enrol)) return { label: "Show QR code" };
  }
  return undefined;
}

/** The first clinic photo of a view, and the newest later photo of that same view. */
export function progressPair(s: Store, p: Patient): { before: Photo; after: Photo } | undefined {
  const first = baselinePhotos(s, p);
  const after = s.photos
    .filter((x) => x.patientId === p.id && first.has(x.view) && first.get(x.view)!.id !== x.id && x.takenAt > first.get(x.view)!.takenAt)
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
  return after && { before: first.get(after.view)!, after };
}
