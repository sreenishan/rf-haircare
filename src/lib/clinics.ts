import { nextId } from "./store";
import type { Clinic, Patient, Store, User } from "./types";

/**
 * Several clinics (branches) in one database. The filter runs where records
 * are loaded and saved (db() and tx() in store.ts), so a page can't forget it:
 * `s.clinics` holds the clinics in view, every list holds only their records,
 * and `s.all` is the whole database for the few checks that need it.
 */

/** Remembers which clinic someone with several of them is looking at. */
export const CLINIC_COOKIE = "hs_clinic";

type Person = Pick<User, "role" | "clinicIds">;

export const worksAt = (u: Person, clinicId: number) => u.role === "owner" || Boolean(u.clinicIds?.includes(clinicId));

/** The clinics this person may see. */
export const clinicsOf = (s: Store, u: Person): Clinic[] => (s.all ?? s).clinics.filter((c) => worksAt(u, c.id));

/** Doctors who can be booked at the clinics in view, or at one of them. */
export const doctorsHere = (s: Store, clinicId?: number): User[] =>
  s.users.filter((u) => u.role === "doctor" && u.active && (clinicId ? worksAt(u, clinicId) : s.clinics.some((c) => worksAt(u, c.id))));

export const clinicById = (s: Store, id: number): Clinic => {
  const list = (s.all ?? s).clinics;
  return list.find((c) => c.id === id) ?? list[0];
};
export const clinicOfPatient = (s: Store, p: Pick<Patient, "clinicId">) => clinicById(s, p.clinicId);

/** What a letterhead or the patient app shows about a clinic. */
export const clinicDetails = (c: Clinic) => ({ clinicName: c.name, clinicAddress: c.address, clinicPhone: c.phone });

/** RFH/2026/00012: the clinic's code, the year and a running number of that clinic. */
export function newUhid(s: Store, clinicId: number, now = new Date()): string {
  const year = now.getFullYear();
  // The first clinic keeps the counter it had before there were others.
  const n = nextId(s, clinicId === 1 ? `uhid${year}` : `uhid${year}-${clinicId}`);
  return `${clinicById(s, clinicId).code}/${year}/${String(n).padStart(5, "0")}`;
}

/** Lists whose rows belong to one patient. */
const OF_PATIENT = [
  "intakes", "caseSheets", "gradings", "photos", "plans", "doseLogs", "packages", "treatmentSessions", "reviews", "releases",
  "followUps", "hairChecks", "questions", "consents", "exportLog", "erasureRequests", "orders",
] as const;

/** The same records with only these clinics in them. Rows are shared, so a change to one is a change to the original. */
export function onlyClinics(all: Store, ids: number[]): Store {
  if (all.clinics.every((c) => ids.includes(c.id))) return { ...all, all };
  const here = (x: { clinicId: number }) => ids.includes(x.clinicId);
  const s: Store = {
    ...all,
    all,
    clinics: all.clinics.filter((c) => ids.includes(c.id)),
    patients: all.patients.filter(here),
    appointments: all.appointments.filter(here),
    queue: all.queue.filter(here),
    skinReferrals: all.skinReferrals.filter(here),
  };
  const patients = new Set(s.patients.map((p) => p.id));
  for (const key of OF_PATIENT) (s as unknown as Record<string, unknown[]>)[key] = (all[key] as { patientId: number }[]).filter((x) => patients.has(x.patientId));
  // Lines without a patient can name people of any clinic, so they need the right to see all of them.
  s.audit = all.audit.filter((x) => x.patientId && patients.has(x.patientId));
  return s;
}

/** Stops a save that would write into a clinic, or on a patient, the person may not see. */
export function checkClinics(s: Store, isNew: (list: string, row: { id: number }) => boolean) {
  const clinics = new Set(s.clinics.map((c) => c.id));
  const patients = new Set(s.patients.map((p) => p.id));
  const bad =
    (["patients", "appointments", "queue", "skinReferrals"] as const).some((k) => s[k].some((x) => !clinics.has(x.clinicId))) ||
    OF_PATIENT.some((k) => (s[k] as { id: number; patientId: number }[]).some((x) => isNew(k, x) && !patients.has(x.patientId)));
  if (bad) throw new Error("This record belongs to another clinic.");
}
