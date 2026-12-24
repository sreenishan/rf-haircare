"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorizePatient } from "@/lib/auth";
import { busyTimes } from "@/lib/day";
import { CANCELLED_BY_PATIENT, DAYS_AHEAD, NOTICE_MINUTES, ONLINE, VISIT_MINUTES, needsFirstVisit, openVisit } from "@/lib/first-visit";
import { flash } from "@/lib/flash";
import { freeTimes, toMinutes } from "@/lib/slots";
import { audit, nextId, tx } from "@/lib/store";
import { addDays, fmtDateTime, isoDay, str } from "@/lib/utils";
import { failPath } from "@/lib/writes";

/** A patient's own first visit. They only ever reach their own booking, never one by id. */

export async function saveFirstVisit(_prev: { error?: string }, fd: FormData): Promise<{ error?: string }> {
  const { patientId } = await authorizePatient();
  const date = str(fd, "date");
  const time = str(fd, "time");
  const concern = str(fd, "concern").slice(0, 300);
  const doctorId = Number(str(fd, "doctorId")) || undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a day and a time." };
  const at = new Date(`${date}T${time}:00`);
  if (Number.isNaN(at.getTime()) || date > isoDay(addDays(new Date(), DAYS_AHEAD))) return { error: `Choose a day within the next ${DAYS_AHEAD} days.` };

  const result = await tx((s): { error: string } | { moved: boolean } => {
    const p = s.patients.find((x) => x.id === patientId);
    const visit = openVisit(s, patientId);
    if (!p || (!visit && !needsFirstVisit(s, p))) return { error: "You have already had your first visit. Your clinic books the next ones." };
    if (visit && (visit.status === "arrived" || new Date(visit.scheduledAt).getTime() <= Date.now())) return { error: "Your visit has already started, so it can't be changed here." };
    const doctors = s.users.filter((u) => u.role === "doctor" && u.active).map((u) => u.id);
    if (doctorId && !doctors.includes(doctorId)) return { error: "Choose one of the listed doctors." };
    const clock = new Date();
    const free = freeTimes(
      { busy: busyTimes(s, isoDay(clock)), doctors, doctorId, date, minutes: visit?.durationMin ?? VISIT_MINUTES, ignoreVisit: visit?.id },
      { today: isoDay(clock), minute: clock.getHours() * 60 + clock.getMinutes() + NOTICE_MINUTES }
    );
    if (!free.includes(toMinutes(time))) return { error: "That time was just taken. Choose another time." };

    if (visit) {
      // A new time needs a new yes from the clinic; they are told which time it was.
      if (visit.status === "booked") visit.movedFrom = visit.scheduledAt;
      Object.assign(visit, { status: "requested", scheduledAt: at.toISOString(), doctorId, bookedBy: ONLINE, bookedAt: clock.toISOString() });
    } else {
      const lately = s.appointments.filter((a) => a.patientId === patientId && clock.getTime() - new Date(a.bookedAt).getTime() < 86_400_000);
      if (lately.length >= 5) return { error: "You have booked and cancelled many times today. Please call the clinic." };
      // An older request nobody answered in time is over once a new one is made.
      for (const a of s.appointments) if (a.patientId === patientId && a.status === "requested") Object.assign(a, { status: "cancelled", closedNote: "Not answered in time" });
      s.appointments.push({
        id: nextId(s, "appointments"),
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
        bookedBy: ONLINE,
        bookedAt: clock.toISOString(),
      });
    }
    // Until the first visit, the patient belongs to the doctor they chose.
    if (doctorId && needsFirstVisit(s, p)) p.doctorId = doctorId;
    audit(s, { by: p.name, action: visit ? "New time asked for online" : "First visit asked for online", patientId, detail: fmtDateTime(at) });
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
    audit(s, { by: a.name, action: "First visit cancelled online", patientId, detail: fmtDateTime(a.scheduledAt) });
    return true;
  });
  if (!done) redirect(failPath("/app/visit", "This visit can't be cancelled here any more. Please call the clinic."));
  revalidatePath("/app");
  revalidatePath("/appointments");
  await flash("Your visit is cancelled. You can book a new time whenever you like.");
  redirect("/app");
}
