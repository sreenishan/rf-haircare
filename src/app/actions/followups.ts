"use server";

import { revalidatePath } from "next/cache";
import { audit, nextId, tx } from "@/lib/store";
import { authorize, authorizePatient } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { CAUSE_LABEL, followUpFor } from "@/lib/followups";
import { hasConsent } from "@/lib/hair";
import { addDays, daysBetween, fmtDate, fmtDateTime, str } from "@/lib/utils";
import { hmLabel } from "@/lib/slots";
import type { FollowUp, FollowUpCause, HairCheck } from "@/lib/types";
import type { FormResult } from "@/components/ui/side-panel";

const STAFF_RESULTS = ["promised", "visit", "no_answer", "ask_doctor"];
const DOCTOR_RESULTS = ["no_change", "book_visit", "doctor_called"];

/** When to call again after no answer. */
function callAgain(choice: string): Date | undefined {
  const now = new Date();
  if (choice === "2h") return new Date(now.getTime() + 2 * 3_600_000);
  if (choice === "tomorrow" || choice === "3d") {
    const d = addDays(now, choice === "3d" ? 3 : 1);
    d.setHours(10, 0, 0, 0);
    return d;
  }
  return undefined;
}

/** Saves what came out of a call, or the doctor's answer. "Booked a visit" books it as well. */
export async function saveFollowUp(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize(CAN.followUps);
  const patientId = Number(str(fd, "patientId"));
  const result = str(fd, "result") as FollowUp["result"];
  const note = str(fd, "note").slice(0, 500);
  const causeRaw = str(fd, "cause");
  const cause = causeRaw in CAUSE_LABEL ? (causeRaw as FollowUpCause) : undefined;
  if (!(user.role === "doctor" ? DOCTOR_RESULTS : STAFF_RESULTS).includes(result)) return { error: "Choose what happened." };
  if (["promised", "visit", "ask_doctor"].includes(result) && !cause) return { error: "Choose the reason the patient gave." };
  if (result === "promised" && cause === "side_effect") return { error: "Itching or a side effect is for the doctor. Choose Ask the doctor or Booked a visit." };
  if (result === "ask_doctor" && note.length < 5) return { error: "Write the question for the doctor." };

  const now = new Date();
  let nextAt: Date | undefined;
  const date = str(fd, "date");
  const time = str(fd, "time");
  if (result === "visit") {
    const at = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? new Date(`${date}T${time}:00`) : undefined;
    if (!at || Number.isNaN(at.getTime())) return { error: "Choose the date and time of the visit." };
    if (at <= now) return { error: "That time has already passed. Choose a later time." };
    if (daysBetween(now, at) > 180) return { error: "Book within the next six months." };
    // Look again on the day of the visit, and never later than a week from now.
    nextAt = new Date(Math.min(at.getTime(), addDays(now, 7).getTime()));
  } else if (result === "no_answer") {
    nextAt = callAgain(str(fd, "again"));
    if (!nextAt) return { error: "Choose when to call again." };
  } else if (result === "promised") nextAt = addDays(now, 3);
  else if (result === "no_change" || result === "doctor_called") nextAt = addDays(now, 7);

  const saved = await tx((s) => {
    const p = s.patients.find((x) => x.id === patientId && x.status === "active");
    if (!p) return undefined;
    let booked = "";
    if (result === "visit") {
      const books = followUpFor(s, p)?.books ?? { label: "Follow-up visit" };
      const session = s.treatmentSessions.find((x) => x.id === books.sessionId && x.patientId === p.id && x.status !== "done");
      if (session) {
        session.scheduledAt = new Date(`${date}T${time}:00`).toISOString();
        session.status = "scheduled";
      } else {
        const id = nextId(s, "reviews");
        s.reviews.push({ id, patientId: p.id, label: books.label, dueDate: date, mode: "in_clinic", status: "scheduled", slot: time, bookedBy: "clinic" });
        const old = s.reviews.find((r) => r.id === books.reviewId && r.patientId === p.id);
        if (old) {
          if (old.status === "scheduled") old.status = "missed";
          old.rebookedAs = id;
        }
      }
      booked = `${books.label} on ${fmtDate(date)}, ${hmLabel(time)}`;
    }
    s.followUps.push({ id: nextId(s, "followUps"), patientId: p.id, at: now.toISOString(), byId: user.id, by: user.name, result, cause, note: [booked, note].filter(Boolean).join(". "), nextAt: nextAt?.toISOString() });
    audit(s, { by: user.name, action: DOCTOR_RESULTS.includes(result) ? "Follow-up answered" : "Follow-up call", patientId: p.id, detail: booked || result.replace("_", " ") });
    return { name: p.name, booked };
  });
  if (!saved) return { error: "This patient is no longer in treatment." };
  revalidatePath("/", "layout");
  await flash(
    {
      promised: `${saved.name}: saved. The list checks again in 3 days.`,
      visit: `${saved.name}: ${saved.booked} is booked.`,
      no_answer: `${saved.name}: call again on ${fmtDateTime(nextAt)}.`,
      ask_doctor: `${saved.name}: your question is with the doctor.`,
      no_change: `${saved.name}: your answer is saved.`,
      book_visit: `${saved.name}: staff will call to book a visit.`,
      doctor_called: `${saved.name}: your call is saved.`,
    }[result]
  );
  return { done: Date.now() };
}

/** Takes back the newest entry of this patient, if the same person saved it in the last 30 minutes. A booked visit is changed under Reviews. */
export async function undoFollowUp(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize(CAN.followUps);
  const id = Number(str(fd, "id"));
  const name = await tx((s) => {
    const f = s.followUps.find((x) => x.id === id && x.byId === user.id && x.result !== "visit" && Date.now() - new Date(x.at).getTime() < 30 * 60_000);
    if (!f || s.followUps.some((x) => x.patientId === f.patientId && x.id > f.id)) return undefined;
    s.followUps = s.followUps.filter((x) => x !== f);
    audit(s, { by: user.name, action: "Follow-up taken back", patientId: f.patientId, detail: f.result.replace("_", " ") });
    return s.patients.find((p) => p.id === f.patientId)?.name ?? "";
  });
  if (name === undefined) return { error: "This can no longer be taken back." };
  revalidatePath("/", "layout");
  await flash(`${name}: taken back.`, "info");
  return { done: Date.now() };
}

/** The patient's weekly answer. "Worse" goes straight to the doctor's list. */
export async function sendHairCheck(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { patientId } = await authorizePatient();
  const feeling = str(fd, "feeling") as HairCheck["feeling"];
  const note = str(fd, "note").slice(0, 300);
  if (!["better", "same", "worse"].includes(feeling)) return { error: "Choose one answer." };
  const ok = await tx((s) => {
    if (!hasConsent(s, patientId, "clinical_record")) return false;
    const last = s.hairChecks.filter((c) => c.patientId === patientId).at(-1);
    // One answer a week; a second tap the same day changes the first.
    if (last && daysBetween(last.at, new Date()) === 0) Object.assign(last, { feeling, note, at: new Date().toISOString() });
    else s.hairChecks.push({ id: nextId(s, "hairChecks"), patientId, at: new Date().toISOString(), feeling, note });
    return true;
  });
  if (!ok) return { error: "You have withdrawn consent for your clinical record, so answers can't be stored." };
  revalidatePath("/app", "layout");
  await flash(feeling === "worse" ? "Your doctor will see this." : "Thank you. Your doctor can see this.");
  return { done: Date.now() };
}
