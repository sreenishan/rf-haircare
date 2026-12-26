"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorizePatient } from "@/lib/auth";
import { busyTimes } from "@/lib/day";
import { CANCELLED_BY_PATIENT, DAYS_AHEAD, NOTICE_MINUTES, ONLINE, VISIT_MINUTES, needsFirstVisit, openVisit, visitName } from "@/lib/first-visit";
import { flash } from "@/lib/flash";
import { recordConsent } from "@/lib/questions";
import { doctorsHere, worksAt } from "@/lib/clinics";
import { freeTimes, toMinutes } from "@/lib/slots";
import { audit, nextId, tx } from "@/lib/store";
import { addDays, fmtDateTime, isoDay, str } from "@/lib/utils";
import { failPath } from "@/lib/writes";

/** A patient's own first visit or video call. They only ever reach their own booking, never one by id. */

export async function saveFirstVisit(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const { patientId } = await authorizePatient();
  const date = str(fd, "date");
  const time = str(fd, "time");
  const concern = str(fd, "concern").slice(0, 300);
  const doctorId = Number(str(fd, "doctorId")) || undefined;
  const online = str(fd, "mode") === "online";
  const agrees = fd.get("consent") === "on";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a day and a time." };
  const at = new Date(`${date}T${time}:00`);
  if (Number.isNaN(at.getTime()) || date > isoDay(addDays(new Date(), DAYS_AHEAD))) return { error: `Choose a day within the next ${DAYS_AHEAD} days.` };

  const result = await tx((s): { error: string } | { moved: boolean } => {
    const p = s.patients.find((x) => x.id === patientId);
    const visit = openVisit(s, patientId);
    if (!p || p.status !== "active") return { error: "Your treatment has ended. Please call the clinic to start again." };
    const first = visit ? visit.purpose === "first" : needsFirstVisit(s, p);
    // Someone who is already a patient books video calls here; the clinic books their other visits.
    const mode = online || !first ? "online" : "in_clinic";
    if (mode === "online" && recordConsent(s, patientId) !== "yes") {
      if (recordConsent(s, patientId) === "withdrawn") return { error: "You have withdrawn consent for your clinical record. Please call the clinic." };
      if (!agrees) return { error: "Tick the box, so your doctor may write down what you talk about." };
      s.consents.push({ id: nextId(s, "consents"), patientId, purpose: "clinical_record", grantedAt: new Date().toISOString(), recordedBy: p.name, method: "patient_app" });
      audit(s, { by: p.name, action: "Consent given in app", patientId, detail: "Clinical record, with a video booking" });
    }
    if (visit && (visit.status === "arrived" || new Date(visit.scheduledAt).getTime() <= Date.now())) return { error: "Your visit has already started, so it can't be changed here." };
    // A first visit can be at any clinic; after that the patient belongs to one.
    const asked = Number(str(fd, "clinicId"));
    if (first && asked && !s.clinics.some((c) => c.id === asked)) return { error: "Choose one of the listed clinics." };
    const clinicId = first && asked ? asked : visit?.clinicId ?? p.clinicId;
    const doctors = doctorsHere(s, clinicId).map((u) => u.id);
    if (doctorId && !doctors.includes(doctorId)) return { error: "Choose one of the listed doctors." };
    const clock = new Date();
    const free = freeTimes(
      { busy: busyTimes(s, isoDay(clock), DAYS_AHEAD + 1), clinicId, doctors, doctorId, date, minutes: visit?.durationMin ?? VISIT_MINUTES, ignoreVisit: visit?.id },
      { today: isoDay(clock), minute: clock.getHours() * 60 + clock.getMinutes() + NOTICE_MINUTES }
    );
    if (!free.includes(toMinutes(time))) return { error: "That time was just taken. Choose another time." };

    if (visit) {
      // A new time needs a new yes from the clinic; they are told which time it was.
      if (visit.status === "booked") visit.movedFrom = visit.scheduledAt;
      Object.assign(visit, { clinicId, status: "requested", scheduledAt: at.toISOString(), doctorId, mode, bookedBy: ONLINE, bookedAt: clock.toISOString() });
    } else {
      const lately = s.appointments.filter((a) => a.patientId === patientId && clock.getTime() - new Date(a.bookedAt).getTime() < 86_400_000);
      if (lately.length >= 5) return { error: "You have booked and cancelled many times today. Please call the clinic." };
      // An older request nobody answered in time is over once a new one is made.
      for (const a of s.appointments) if (a.patientId === patientId && a.status === "requested") Object.assign(a, { status: "cancelled", closedNote: "Not answered in time" });
      s.appointments.push({
        id: nextId(s, "appointments"),
        clinicId,
        name: p.name,
        phone: p.phone,
        age: p.age,
        sex: p.sex,
        city: p.city,
        concern,
        doctorId,
        scheduledAt: at.toISOString(),
        durationMin: VISIT_MINUTES,
        status: "requested",
        patientId,
        notes: "",
        mode,
        purpose: first ? "first" : "video",
        bookedBy: ONLINE,
        bookedAt: clock.toISOString(),
      });
    }
    // Until the first visit, the patient belongs to the clinic and doctor they chose.
    if (needsFirstVisit(s, p)) {
      const own = s.users.find((u) => u.id === p.doctorId);
      p.clinicId = clinicId;
      p.doctorId = doctorId ?? (own && worksAt(own, clinicId) ? own.id : doctors[0] ?? p.doctorId);
    }
    audit(s, { by: p.name, action: visit ? "New time asked for online" : `${visitName({ mode, purpose: first ? "first" : "video" })} asked for online`, patientId, detail: fmtDateTime(at) });
    return { moved: Boolean(visit) };
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/app");
  revalidatePath("/appointments");
  await flash(`${result.moved ? "New time" : "Request"} sent for ${fmtDateTime(at)}. The clinic will confirm it here.`);
  redirect("/app");
}

export async function cancelFirstVisit() {
  const { patientId } = await authorizePatient();
  const done = await tx((s) => {
    const a = openVisit(s, patientId);
    if (!a || a.status === "arrived" || new Date(a.scheduledAt).getTime() <= Date.now()) return false;
    a.status = "cancelled";
    a.closedNote = CANCELLED_BY_PATIENT;
    a.cancelAlertAt = new Date().toISOString();
    a.movedFrom = undefined;
    audit(s, { by: a.name, action: `${visitName(a)} cancelled online`, patientId, detail: fmtDateTime(a.scheduledAt) });
    return true;
  });
  if (!done) redirect(failPath("/app/visit", "This visit can't be cancelled here any more. Please call the clinic."));
  revalidatePath("/app");
  revalidatePath("/appointments");
  await flash("Your visit is cancelled. You can book a new time whenever you like.");
  redirect("/app");
}
