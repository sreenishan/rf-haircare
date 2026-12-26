"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { bookStandardReviews, failPath } from "@/lib/writes";
import { CANCELLED_BY_PATIENT, NOT_ACCEPTED, consentMissing } from "@/lib/first-visit";
import { fmtDateTime, isoDay, str } from "@/lib/utils";
import { DURATIONS } from "@/lib/slots";
import { worksAt } from "@/lib/clinics";
import { CHOOSE_CLINIC, clinicFrom } from "@/lib/clinic-pick";
import { awayProblem } from "@/lib/leave";
import type { Appointment, Store } from "@/lib/types";

/**
 * First-visit appointments for people who are not hair patients yet. Front
 * desk (or a doctor, or the owner) books them; on the day they are checked in
 * and enrolled, which turns the booking into a hair patient record.
 */

function fail(back: string, message: string): never {
  redirect(failPath(back, message));
}

function backFor(fd: FormData, fallback = "/appointments") {
  const b = str(fd, "back");
  return b.startsWith("/appointments") ? b : fallback;
}

/** "YYYY-MM-DD" + "HH:MM" in clinic (server) time, or null. */
function when(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Another first visit with the same doctor that overlaps this one. */
function clash(s: Store, doctorId: number | undefined, start: Date, minutes: number, ignoreId?: number): Appointment | undefined {
  if (!doctorId) return undefined;
  const end = start.getTime() + minutes * 60_000;
  // Their visits at another clinic count too.
  return (s.all ?? s).appointments.find((a) => {
    if (a.id === ignoreId || a.doctorId !== doctorId || (a.status !== "requested" && a.status !== "booked" && a.status !== "arrived")) return false;
    const aStart = new Date(a.scheduledAt).getTime();
    return aStart < end && start.getTime() < aStart + a.durationMin * 60_000;
  });
}

/** Who has that time. Someone at a clinic this person can't see stays unnamed. */
const nameOf = (s: Store, a: Appointment) => (s.appointments.includes(a) ? a.name : "someone at another clinic");
const away = (s: Store, clinicId: number, doctorId: number | undefined, at: Date, minutes: number) =>
  awayProblem(s, { clinicId, doctorId, date: isoDay(at), start: at.getHours() * 60 + at.getMinutes(), minutes });
const doctorOk = (s: Store, doctorId: number | undefined, clinicId: number) => !doctorId || s.users.some((u) => u.id === doctorId && worksAt(u, clinicId));
const NOT_HERE = "That doctor does not work at this clinic. Choose another doctor.";

type Slot = { start: Date; minutes: number; doctorId?: number };

function readSlot(fd: FormData, s: Store): Slot | string {
  const start = when(str(fd, "date"), str(fd, "time"));
  if (!start) return "Choose the date and time of the visit.";
  if (start.getTime() < Date.now() - 15 * 60_000) return "That time has already passed. Choose a later time.";
  if (start.getTime() > Date.now() + 180 * 86_400_000) return "Book within the next six months.";
  const minutes = Number(str(fd, "duration") || 30);
  if (!DURATIONS.includes(minutes)) return "Choose how long the visit takes.";
  const doctorRaw = str(fd, "doctorId");
  const doctorId = doctorRaw ? Number(doctorRaw) : undefined;
  if (doctorId && !s.users.some((u) => u.id === doctorId && u.role === "doctor" && u.active)) return "Choose an active doctor, or leave the doctor open.";
  return { start, minutes, doctorId };
}

/** What a form in the side panel gets back: a message to show, or the day to open. */
type Result = { error?: string; date?: string };

export async function bookAppointment(_prev: Result, fd: FormData): Promise<Result> {
  const user = await authorize("appointments");
  const name = str(fd, "name");
  const phone = str(fd, "phone").replace(/\D/g, "").slice(-10);
  const ageRaw = str(fd, "age");
  const age = ageRaw ? Number(ageRaw) : undefined;
  const sex = str(fd, "sex") as Appointment["sex"] | "";
  const city = str(fd, "city").slice(0, 60);
  const concern = str(fd, "concern").slice(0, 300);
  const notes = str(fd, "notes").slice(0, 500);
  if (name.length < 2 || name.length > 80) return { error: "Enter the person's full name." };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Enter a 10-digit Indian mobile number." };
  if (age !== undefined && (!Number.isInteger(age) || age < 1 || age > 110)) return { error: "Enter an age between 1 and 110, or leave it empty." };
  if (sex && !["M", "F", "O"].includes(sex)) return { error: "Choose the sex, or leave it empty." };

  const s0 = await db();
  const slot = readSlot(fd, s0);
  if (typeof slot === "string") return { error: slot };
  const clinicId = clinicFrom(fd, s0);
  if (!clinicId) return { error: CHOOSE_CLINIC };
  if (!doctorOk(s0, slot.doctorId, clinicId)) return { error: NOT_HERE };
  const created = await tx((s) => {
    const gone = away(s, clinicId, slot.doctorId, slot.start, slot.minutes);
    if (gone) return { error: gone };
    const other = clash(s, slot.doctorId, slot.start, slot.minutes);
    if (other) return { error: `The doctor already has a first visit with ${nameOf(s, other)} at ${fmtDateTime(other.scheduledAt)}. Choose another time.` };
    const id = nextId(s, "appointments");
    s.appointments.push({
      id,
      clinicId,
      name,
      phone,
      age,
      sex: sex || undefined,
      city,
      concern,
      doctorId: slot.doctorId,
      scheduledAt: slot.start.toISOString(),
      durationMin: slot.minutes,
      status: "booked",
      notes,
      mode: "in_clinic",
      purpose: "first",
      bookedBy: user.name,
      bookedAt: new Date().toISOString(),
    });
    audit(s, { by: user.name, action: "First visit booked", detail: `Appointment ${id}: ${name}, ${fmtDateTime(slot.start)}` });
    return { id };
  });
  if ("error" in created) return { error: created.error };
  revalidatePath("/appointments");
  await flash(`First visit booked for ${name}, ${fmtDateTime(slot.start)}.`);
  return { date: str(fd, "date") };
}

export async function rescheduleAppointment(_prev: Result, fd: FormData): Promise<Result> {
  const user = await authorize("appointments");
  const id = Number(str(fd, "appointmentId"));
  const s0 = await db();
  const slot = readSlot(fd, s0);
  if (typeof slot === "string") return { error: slot };
  const err = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (!a || a.status === "enrolled") return "That appointment can no longer be changed.";
    if (!doctorOk(s, slot.doctorId, a.clinicId)) return NOT_HERE;
    const gone = away(s, a.clinicId, slot.doctorId, slot.start, slot.minutes);
    if (gone) return gone;
    const other = clash(s, slot.doctorId, slot.start, slot.minutes, id);
    if (other) return `The doctor already has a first visit with ${nameOf(s, other)} at ${fmtDateTime(other.scheduledAt)}. Choose another time.`;
    const was = a.status;
    a.scheduledAt = slot.start.toISOString();
    a.durationMin = slot.minutes;
    a.doctorId = slot.doctorId;
    a.status = "booked";
    a.arrivedAt = undefined;
    a.closedNote = undefined;
    a.movedFrom = undefined;
    a.cancelAlertAt = undefined;
    audit(s, { by: user.name, action: was === "requested" ? "Online request accepted for another time" : was === "booked" ? "First visit moved" : "First visit rebooked", detail: `Appointment ${id}: ${a.name}, ${fmtDateTime(slot.start)}` });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/appointments");
  await flash(`Visit saved for ${fmtDateTime(slot.start)}.`);
  return { date: str(fd, "date") };
}

const NEXT: Record<string, { from: Appointment["status"][]; label: string }> = {
  arrived: { from: ["booked"], label: "Checked in" },
  cancelled: { from: ["booked", "arrived"], label: "First visit cancelled" },
  no_show: { from: ["booked"], label: "Marked no-show" },
  booked: { from: ["arrived", "cancelled", "no_show"], label: "Status undone" },
};

const SAID: Record<string, string> = { arrived: "checked in", cancelled: "visit cancelled", no_show: "did not come", booked: "back to booked" };

/** Check in, cancel, mark no-show, or undo the last of those. */
export async function setAppointmentStatus(fd: FormData) {
  const user = await authorize("appointments");
  const back = backFor(fd);
  const id = Number(str(fd, "appointmentId"));
  const status = str(fd, "status") as Appointment["status"];
  const note = str(fd, "note").slice(0, 300);
  const rule = NEXT[status];
  if (!rule) fail(back, "Unknown appointment status.");
  let who = "";
  let said = SAID[status];
  const err = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (!a || !rule.from.includes(a.status)) return "That appointment has already changed. Refresh the page.";
    if (status === "no_show" && new Date(a.scheduledAt).getTime() > Date.now()) return "You can mark a no-show only after the visit time.";
    if (status === "booked" && a.closedNote === CANCELLED_BY_PATIENT) return `${a.name} cancelled this visit. Use Rebook if they want to come after all.`;
    // Undoing a "no" puts the request back; it does not accept it.
    const next = status === "booked" && a.closedNote?.startsWith(NOT_ACCEPTED) ? "requested" : status;
    if (status === "booked" && a.status !== "arrived") {
      const other = clash(s, a.doctorId, new Date(a.scheduledAt), a.durationMin, id);
      if (other) return `That time now belongs to ${nameOf(s, other)}. Rebook ${a.name} for another time.`;
    }
    who = a.name;
    if (next === "requested") said = "waiting for your answer again";
    a.status = next;
    a.arrivedAt = status === "arrived" ? new Date().toISOString() : status === "booked" ? undefined : a.arrivedAt;
    a.closedNote = status === "cancelled" || status === "no_show" ? note || undefined : undefined;
    audit(s, { by: user.name, action: rule.label, detail: `Appointment ${id}: ${a.name}${note ? `, ${note}` : ""}` });
    return null;
  });
  if (err) fail(back, err);
  revalidatePath("/appointments");
  await flash(`${who}: ${said}.`, status === "cancelled" || status === "no_show" ? "warning" : "success", status === "booked" ? undefined : { id, back });
  redirect(back);
}

/** The clinic's yes or no to a visit asked for in the patient app. */
export async function answerRequest(fd: FormData) {
  const user = await authorize("appointments");
  const back = backFor(fd);
  const id = Number(str(fd, "appointmentId"));
  const accept = str(fd, "answer") === "accept";
  const message = str(fd, "note").slice(0, 200);
  let who = "";
  const err = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (!a || a.status !== "requested") return "That request has already been answered. Refresh the page.";
    if (accept) {
      if (new Date(a.scheduledAt).getTime() <= Date.now()) return `The time ${a.name} asked for has passed. Choose another time for them.`;
      const gone = away(s, a.clinicId, a.doctorId, new Date(a.scheduledAt), a.durationMin);
      if (gone) return gone;
      const other = clash(s, a.doctorId, new Date(a.scheduledAt), a.durationMin, id);
      if (other) return `The doctor already has a first visit with ${nameOf(s, other)} at ${fmtDateTime(other.scheduledAt)}. Choose another time for ${a.name}.`;
    }
    who = a.name;
    a.status = accept ? "booked" : "cancelled";
    a.closedNote = accept ? undefined : message ? `${NOT_ACCEPTED}: ${message}` : NOT_ACCEPTED;
    a.movedFrom = undefined;
    audit(s, { by: user.name, action: accept ? "Online request accepted" : "Online request declined", patientId: a.patientId, detail: `Appointment ${id}: ${a.name}, ${fmtDateTime(a.scheduledAt)}` });
    return null;
  });
  if (err) fail(back, err);
  revalidatePath("/appointments");
  revalidatePath("/app");
  await flash(accept ? `${who}: visit accepted.` : `${who}: request declined.`, accept ? "success" : "warning", accept ? undefined : { id, back });
  redirect(back);
}

/** Clears the "patient cancelled" alert for the whole team. */
export async function markCancelSeen(fd: FormData) {
  await authorize("appointments");
  const id = Number(str(fd, "appointmentId"));
  await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (a) a.cancelAlertAt = undefined;
  });
  revalidatePath("/appointments");
  redirect(backFor(fd));
}

/**
 * Finishes the first visit of someone who signed up in the app. They already
 * have a record, so this records the signed form and books the reviews on it.
 */
export async function startCare(fd: FormData) {
  const user = await authorize("enrol");
  const back = backFor(fd);
  const id = Number(str(fd, "appointmentId"));
  const signed = fd.get("consentClinical") === "on";
  const result = await tx((s): { error: string } | { name: string; patientId: number } => {
    const a = s.appointments.find((x) => x.id === id);
    const p = a && s.patients.find((x) => x.id === a.patientId && x.status !== "erased");
    if (!a || !p || a.purpose !== "first" || (a.status !== "arrived" && !(a.mode === "online" && a.status === "booked"))) return { error: "That visit has already changed. Refresh the page." };
    if (a.mode === "online" && (user.role !== "doctor" || fd.get("identity") !== "on" || fd.get("teleConsent") !== "on")) return { error: "After a video call, the doctor confirms who the patient is and that they agreed to the call." };
    const now = new Date();
    if (consentMissing(s, a)) {
      if (!signed) return { error: "Record the patient's signed consent before starting care." };
      if (a.mode === "online") return { error: "The patient has withdrawn their consent in the app. Speak to them before starting care." };
      s.consents.push({ id: nextId(s, "consents"), patientId: p.id, purpose: "clinical_record", grantedAt: now.toISOString(), recordedBy: user.name, method: "in_clinic_signed" });
    }
    a.status = "enrolled";
    if (a.doctorId) p.doctorId = a.doctorId;
    if (!s.reviews.some((r) => r.patientId === p.id) && !s.plans.some((x) => x.patientId === p.id)) {
      // Treatment weeks count from this visit, not from the day they signed up.
      p.enrolledAt = now.toISOString();
      bookStandardReviews(s, p.id, now);
    }
    audit(s, { by: user.name, action: "First visit finished", patientId: p.id, detail: `Appointment ${a.id}: care started on the existing app record` });
    return { name: p.name, patientId: p.id };
  });
  if ("error" in result) fail(back, result.error);
  revalidatePath("/appointments");
  revalidatePath("/patients");
  await flash(`Care started for ${result.name}. Their reviews are booked.`);
  redirect(`/patients/${result.patientId}`);
}

/** Ends a video call with someone who is already a patient. The doctor's note goes into the record. */
export async function finishVideoCall(fd: FormData) {
  const user = await authorize("clinicalWrite");
  const id = Number(str(fd, "appointmentId"));
  const back = `/appointments/${id}/room`;
  const note = str(fd, "outcome").slice(0, 1000);
  if (fd.get("identity") !== "on" || fd.get("teleConsent") !== "on") fail(back, "Confirm who the patient is, and that they agreed to the video call.");
  if (note.length < 5) fail(back, "Write what you saw and advised.");
  const patientId = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id && x.purpose === "video" && (x.status === "arrived" || x.status === "booked"));
    if (!a?.patientId) return undefined;
    Object.assign(a, { status: "enrolled", closedNote: note, doctorId: user.id, arrivedAt: a.arrivedAt ?? new Date().toISOString() });
    audit(s, { by: user.name, action: "Video call finished", patientId: a.patientId, detail: fmtDateTime(a.scheduledAt) });
    return a.patientId;
  });
  if (!patientId) fail(back, "This call was already finished or changed.");
  revalidatePath("/", "layout");
  await flash("Your note is saved in the record.");
  redirect(`/patients/${patientId}`);
}

/** Tells the front desk, while they type, that a mobile number is already on a patient record. */
export async function whoHasNumber(phone: string): Promise<{ id: number; name: string } | null> {
  await authorize("appointments");
  if (typeof phone !== "string" || !/^\d{10}$/.test(phone)) return null;
  const p = (await db()).patients.find((x) => x.phone === phone && x.status !== "erased");
  return p ? { id: p.id, name: p.name } : null;
}
