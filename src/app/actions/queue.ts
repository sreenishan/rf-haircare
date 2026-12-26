"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { worksAt } from "@/lib/clinics";
import { CHOOSE_CLINIC, clinicFrom } from "@/lib/clinic-pick";
import { flash } from "@/lib/flash";
import { queueLine, queueToday } from "@/lib/queue";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";

const STEPS = {
  arrive: { from: "coming", said: "is waiting", log: "Checked in" },
  call: { from: "waiting", said: "is with the doctor", log: "Called in" },
  finish: { from: "with", said: "is finished", log: "Finished at the clinic" },
  // One step back, for a wrong tap.
  back: { from: undefined, said: "moved one step back", log: "Queue step undone" },
} as const;

/** Moves one person along the queue: arrived, with the doctor, finished, or one step back. */
export async function moveInQueue(fd: FormData) {
  const user = await authorize("appointments");
  const ref = str(fd, "ref");
  const op = str(fd, "op") as keyof typeof STEPS;
  const step = Object.hasOwn(STEPS, op) ? STEPS[op] : undefined;
  const doctor = str(fd, "doctor");
  const back = /^\d+$/.test(doctor) ? `/queue?doctor=${doctor}` : "/queue";
  if (!step) redirect(failPath(back, "Unknown step."));

  const result = await tx((s): { error: string } | { name: string } => {
    const now = new Date().toISOString();
    const p = queueToday(s, null).find((x) => x.ref === ref);
    if (!p || p.stage === "done" || (step.from ? p.stage !== step.from : p.stage === "coming")) return { error: "Someone already changed this. The list below is up to date." };
    const a = p.appointmentId ? s.appointments.find((x) => x.id === p.appointmentId) : undefined;
    let line = queueLine(s, ref);

    if (op === "arrive") {
      if (a) Object.assign(a, { status: "arrived", arrivedAt: now });
      else s.queue.push({ id: nextId(s, "queue"), clinicId: p.clinicId, ref, patientId: p.patientId, doctorId: p.doctorId, reason: "", arrivedAt: now });
    } else if (op === "call") {
      if (!line) {
        line = { id: nextId(s, "queue"), clinicId: p.clinicId, ref, patientId: p.patientId, doctorId: p.doctorId, reason: "", arrivedAt: p.arrivedAt! };
        s.queue.push(line);
      }
      line.arrivedAt = p.arrivedAt!;
      line.calledAt = now;
    } else if (op === "finish") {
      if (a || !line) return { error: `Add ${p.name} as a patient to finish the first visit.` };
      line.doneAt = now;
    } else if (p.stage === "with") {
      line!.calledAt = undefined;
    } else {
      s.queue = s.queue.filter((x) => x !== line);
      if (a) Object.assign(a, { status: "booked", arrivedAt: undefined });
    }
    audit(s, { by: user.name, action: step.log, patientId: p.patientId, detail: a ? `Appointment ${a.id}` : p.walkIn ? "Came without a booking" : p.detail });
    return { name: p.name };
  });
  if ("error" in result) redirect(failPath(back, result.error));
  revalidatePath("/queue");
  await flash(`${result.name} ${step.said}.`);
  redirect(back);
}

export type WalkInState = { error?: string; done?: number; /** People who already use this mobile number. */ matches?: { id: number; name: string; uhid: string }[] };

/** Someone who came without a booking: a patient joins the queue, a new person gets a first visit now. */
export async function addWalkIn(_prev: WalkInState, fd: FormData): Promise<WalkInState> {
  const user = await authorize("appointments");
  const name = str(fd, "name");
  const phone = str(fd, "phone").replace(/\D/g, "").slice(-10);
  const reason = str(fd, "reason").slice(0, 300);
  const who = str(fd, "who");
  const doctorRaw = str(fd, "doctorId");
  if (name.length < 2 || name.length > 80) return { error: "Enter the person's full name." };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Enter a 10-digit Indian mobile number." };

  const clinicId = clinicFrom(fd, await db());
  if (!clinicId) return { error: CHOOSE_CLINIC };

  const result = await tx((s): WalkInState & { name?: string } => {
    const doctorId = doctorRaw ? Number(doctorRaw) : undefined;
    if (doctorId && !s.users.some((u) => u.id === doctorId && u.role === "doctor" && u.active && worksAt(u, clinicId))) return { error: "Choose a doctor who works at this clinic, or leave the doctor open." };
    const matches = s.patients.filter((p) => p.clinicId === clinicId && p.phone === phone && p.status !== "erased").map((p) => ({ id: p.id, name: p.name, uhid: p.uhid }));
    if (matches.length && !who) return { matches };
    const now = new Date().toISOString();
    const line = queueToday(s, null).filter((x) => x.stage !== "done");

    if (who && who !== "new") {
      const p = matches.find((m) => m.id === Number(who));
      if (!p) return { error: "Choose who came, or choose someone new.", matches };
      const already = line.find((x) => x.patientId === p.id);
      if (already) return { error: already.stage === "coming" ? `${p.name} has a booking today. Press "Arrived" next to the name.` : `${p.name} is already in the queue.`, matches };
      const id = nextId(s, "queue");
      s.queue.push({ id, clinicId, ref: `w${id}`, patientId: p.id, doctorId, reason, arrivedAt: now });
      audit(s, { by: user.name, action: "Came without a booking", patientId: p.id, detail: reason });
      return { name: p.name };
    }

    const booked = s.appointments.find((a) => a.phone === phone && line.some((x) => x.appointmentId === a.id) && a.name.toLowerCase() === name.toLowerCase());
    if (booked) return { error: booked.status === "arrived" ? `${booked.name} is already in the queue.` : `${booked.name} has a booking today. Press "Arrived" next to the name.` };
    const id = nextId(s, "appointments");
    s.appointments.push({
      id, clinicId, name, phone, city: "", concern: reason, doctorId, scheduledAt: now, durationMin: 15, status: "arrived", notes: "",
      mode: "in_clinic", purpose: "first", bookedBy: user.name, bookedAt: now, arrivedAt: now,
    });
    audit(s, { by: user.name, action: "Came without a booking", detail: `Appointment ${id}: ${name}` });
    return { name };
  });
  if (!result.name) return result;
  revalidatePath("/queue");
  await flash(`${result.name} is waiting.`);
  return { done: Date.now() };
}
