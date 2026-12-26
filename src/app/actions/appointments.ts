"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { failPath } from "@/lib/writes";
import { fmtDateTime, str } from "@/lib/utils";
import type { Appointment, Store } from "@/lib/types";

/**
 * First-visit appointments for people who are not hair patients yet. Front
 * desk (or a doctor, or the owner) books them; on the day they are checked in
 * and enrolled, which turns the booking into a hair patient record.
 */

const DURATIONS = [15, 20, 30, 45, 60];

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
  return s.appointments.find((a) => {
    if (a.id === ignoreId || a.doctorId !== doctorId || (a.status !== "booked" && a.status !== "arrived")) return false;
    const aStart = new Date(a.scheduledAt).getTime();
    return aStart < end && start.getTime() < aStart + a.durationMin * 60_000;
  });
}

type Slot = { start: Date; minutes: number; doctorId?: number };

function readSlot(fd: FormData, s: Store, back: string): Slot {
  const start = when(str(fd, "date"), str(fd, "time"));
  if (!start) fail(back, "Choose the date and time of the visit.");
  if (start.getTime() < Date.now() - 15 * 60_000) fail(back, "That time has already passed. Choose a later time.");
  if (start.getTime() > Date.now() + 180 * 86_400_000) fail(back, "Book within the next six months.");
  const minutes = Number(str(fd, "duration") || 30);
  if (!DURATIONS.includes(minutes)) fail(back, "Choose how long the visit takes.");
  const doctorRaw = str(fd, "doctorId");
  const doctorId = doctorRaw ? Number(doctorRaw) : undefined;
  if (doctorId && !s.users.some((u) => u.id === doctorId && u.role === "doctor" && u.active)) fail(back, "Choose an active doctor, or leave the doctor open.");
  return { start, minutes, doctorId };
}

export async function bookAppointment(fd: FormData) {
  const user = await authorize(CAN.appointments);
  const back = backFor(fd);
  const name = str(fd, "name");
  const phone = str(fd, "phone").replace(/\D/g, "").slice(-10);
  const ageRaw = str(fd, "age");
  const age = ageRaw ? Number(ageRaw) : undefined;
  const sex = str(fd, "sex") as Appointment["sex"] | "";
  const city = str(fd, "city").slice(0, 60);
  const concern = str(fd, "concern").slice(0, 300);
  const notes = str(fd, "notes").slice(0, 500);
  if (name.length < 2 || name.length > 80) fail(back, "Enter the person's full name.");
  if (!/^[6-9]\d{9}$/.test(phone)) fail(back, "Enter a 10-digit Indian mobile number.");
  if (age !== undefined && (!Number.isInteger(age) || age < 1 || age > 110)) fail(back, "Enter an age between 1 and 110, or leave it empty.");
  if (sex && !["M", "F", "O"].includes(sex)) fail(back, "Choose the sex, or leave it empty.");

  const s0 = await db();
  const slot = readSlot(fd, s0, back);
  const created = await tx((s) => {
    const other = clash(s, slot.doctorId, slot.start, slot.minutes);
    if (other) return { error: `The doctor already has a first visit with ${other.name} at ${fmtDateTime(other.scheduledAt)}. Choose another time.` };
    const id = nextId(s, "appointments");
    s.appointments.push({
      id,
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
      bookedBy: user.name,
      bookedAt: new Date().toISOString(),
    });
    audit(s, { by: user.name, action: "First visit booked", detail: `Appointment ${id}: ${name}, ${fmtDateTime(slot.start)}` });
    return { id };
  });
  if ("error" in created) fail(back, created.error ?? "Could not book.");
  revalidatePath("/appointments");
  await flash(`First visit booked for ${name}, ${fmtDateTime(slot.start)}.`);
  const day = str(fd, "date");
  redirect(`/appointments?date=${day}`);
}

export async function rescheduleAppointment(fd: FormData) {
  const user = await authorize(CAN.appointments);
  const back = backFor(fd);
  const id = Number(str(fd, "appointmentId"));
  const s0 = await db();
  const slot = readSlot(fd, s0, back);
  const err = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (!a || a.status === "enrolled") return "That appointment can no longer be changed.";
    const other = clash(s, slot.doctorId, slot.start, slot.minutes, id);
    if (other) return `The doctor already has a first visit with ${other.name} at ${fmtDateTime(other.scheduledAt)}. Choose another time.`;
    const was = a.status;
    a.scheduledAt = slot.start.toISOString();
    a.durationMin = slot.minutes;
    a.doctorId = slot.doctorId;
    a.status = "booked";
    a.arrivedAt = undefined;
    a.closedNote = undefined;
    audit(s, { by: user.name, action: was === "booked" ? "First visit moved" : "First visit rebooked", detail: `Appointment ${id}: ${a.name}, ${fmtDateTime(slot.start)}` });
    return null;
  });
  if (err) fail(back, err);
  revalidatePath("/appointments");
  await flash("Appointment updated.");
  redirect(`/appointments?date=${str(fd, "date")}`);
}

const NEXT: Record<string, { from: Appointment["status"][]; label: string }> = {
  arrived: { from: ["booked"], label: "Checked in" },
  cancelled: { from: ["booked", "arrived"], label: "First visit cancelled" },
  no_show: { from: ["booked"], label: "Marked no-show" },
  booked: { from: ["arrived", "cancelled", "no_show"], label: "Status undone" },
};

/** Check in, cancel, mark no-show, or undo the last of those. */
export async function setAppointmentStatus(fd: FormData) {
  const user = await authorize(CAN.appointments);
  const back = backFor(fd);
  const id = Number(str(fd, "appointmentId"));
  const status = str(fd, "status") as Appointment["status"];
  const note = str(fd, "note").slice(0, 300);
  const rule = NEXT[status];
  if (!rule) fail(back, "Unknown appointment status.");
  const err = await tx((s) => {
    const a = s.appointments.find((x) => x.id === id);
    if (!a || !rule.from.includes(a.status)) return "That appointment has already changed. Refresh the page.";
    if (status === "no_show" && new Date(a.scheduledAt).getTime() > Date.now()) return "You can mark a no-show only after the visit time.";
    a.status = status;
    a.arrivedAt = status === "arrived" ? new Date().toISOString() : status === "booked" ? undefined : a.arrivedAt;
    a.closedNote = status === "cancelled" || status === "no_show" ? note || undefined : undefined;
    audit(s, { by: user.name, action: rule.label, detail: `Appointment ${id}: ${a.name}${note ? `, ${note}` : ""}` });
    return null;
  });
  if (err) fail(back, err);
  revalidatePath("/appointments");
  await flash(rule.label + ".", status === "cancelled" || status === "no_show" ? "warning" : "success");
  redirect(back);
}
