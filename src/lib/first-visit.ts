import type { Appointment, Patient, Store, User } from "./types";
import { hasConsent } from "./hair";

/** First visits and video calls that patients book themselves in the patient app. */

/** `bookedBy` of a visit the patient chose themselves. */
export const ONLINE = "Patient app";
/** Patients can't book a time closer than this, so the team can see it coming. */
export const NOTICE_MINUTES = 60;
export const DAYS_AHEAD = 60;
export const VISIT_MINUTES = 30;
export const CANCELLED_BY_PATIENT = "Cancelled by the patient in the app";
/** Starts the closing note of a request the clinic said no to; the rest is their message to the patient. */
export const NOT_ACCEPTED = "Not accepted";

/** "First visit", "First visit on video" or "Video call". */
export const visitName = (a: Pick<Appointment, "mode" | "purpose">) => (a.purpose === "video" ? "Video call" : a.mode === "online" ? "First visit on video" : "First visit");

/** Signed up in the app and not seen by the clinic yet. */
export function needsFirstVisit(s: Store, p: Patient): boolean {
  return (
    p.source === "app" &&
    p.status === "active" &&
    !s.appointments.some((a) => a.patientId === p.id && a.status === "enrolled") &&
    !s.reviews.some((r) => r.patientId === p.id) &&
    !s.plans.some((x) => x.patientId === p.id)
  );
}

/** The visit this patient is waiting for: still ahead, or checked in and not finished today. */
export function openVisit(s: Store, patientId: number, now = Date.now()): Appointment | undefined {
  return s.appointments
    .filter((a) => {
      if (a.patientId !== patientId) return false;
      const start = new Date(a.scheduledAt).getTime();
      return ((a.status === "booked" || (a.status === "requested" && start > now)) && start + a.durationMin * 60_000 > now) || (a.status === "arrived" && start > now - 86_400_000);
    })
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
}

/** The clinic said no, cancelled, or never answered, and the patient has nothing booked since. */
export function lostVisit(s: Store, patientId: number, now = Date.now()): { title: string; message?: string; /** In the last two weeks: worth saying to someone in treatment. */ recent: boolean } | undefined {
  const last = s.appointments.filter((a) => a.patientId === patientId).sort((a, b) => b.bookedAt.localeCompare(a.bookedAt))[0];
  if (!last) return undefined;
  const what = last.purpose === "video" ? "video call" : "visit";
  const recent = now - new Date(last.bookedAt).getTime() < 14 * 86_400_000;
  if (last.status === "requested" && new Date(last.scheduledAt).getTime() <= now) return { title: `The clinic did not confirm your ${what} in time`, recent };
  if (last.status !== "cancelled" || last.closedNote === CANCELLED_BY_PATIENT) return undefined;
  if (last.closedNote?.startsWith(NOT_ACCEPTED)) return { title: "The clinic could not take the time you chose", message: last.closedNote.slice(NOT_ACCEPTED.length + 2) || undefined, recent };
  return { title: `The clinic cancelled your ${what}`, recent };
}

type Viewer = Pick<User, "id" | "role">;
const seenBy = (user: Viewer) => (a: Appointment) => user.role !== "doctor" || !a.doctorId || a.doctorId === user.id;

/** Online bookings waiting for a yes or no. A doctor sees their own and the ones without a doctor. */
export const visitRequests = (s: Store, user: Viewer) =>
  s.appointments.filter((a) => a.status === "requested" && seenBy(user)(a)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

/** Visits a patient cancelled in the app that nobody has marked as seen. */
export const cancelAlerts = (s: Store, user: Viewer) =>
  s.appointments.filter((a) => a.status === "cancelled" && a.cancelAlertAt && seenBy(user)(a)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));

/** Whether the signed form still has to be recorded when this visit is finished. */
export const consentMissing = (s: Store, a: Appointment) => Boolean(a.patientId) && !hasConsent(s, a.patientId!, "clinical_record");
