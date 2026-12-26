"use server";

import { revalidatePath } from "next/cache";
import { can } from "@/lib/access";
import { authorize, type SignedInUser } from "@/lib/auth";
import { worksAt } from "@/lib/clinics";
import { flash } from "@/lib/flash";
import { DAY, toMove, usuallyOff } from "@/lib/leave";
import { toMinutes } from "@/lib/slots";
import { audit, nextId, tx } from "@/lib/store";
import type { Store } from "@/lib/types";
import { addDays, fmtDate, isoDay, str } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && isoDay(new Date(`${v}T00:00:00`)) === v;
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** The doctor whose days this person may change: their own, or anyone's with the right to. */
function doctorFor(s: Store, me: SignedInUser, id: number) {
  if (me.id !== id && !can(me, "leave")) return undefined;
  return s.users.find((u) => u.id === id && u.role === "doctor" && s.clinics.some((c) => worksAt(u, c.id)));
}
const NOT_YOURS = "You can change only your own days. Ask the clinic owner.";
const span = (from: string, to: string) => (from === to ? fmtDate(from) : `${fmtDate(from)} to ${fmtDate(to)}`);

/** Leave for whole days or part of a day, or an extra day on a usual day off. */
export async function addLeave(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const me = await authorize(["leave", "clinicalWrite"]);
  const doctorId = Number(str(fd, "doctorId"));
  const kind = str(fd, "kind");
  const fromDate = str(fd, "from");
  const toDate = kind === "days" ? str(fd, "to") || fromDate : fromDate;
  const [fromTime, toTime] = [str(fd, "fromTime"), str(fd, "toTime")];
  const today = isoDay();
  if (!["days", "part", "extra"].includes(kind)) return { error: "Choose what to mark." };
  if (!isDate(fromDate) || !isDate(toDate)) return { error: "Choose the day." };
  if (fromDate < today) return { error: "Choose today or a later day." };
  if (toDate < fromDate) return { error: "The last day is before the first day." };
  if (toDate > isoDay(addDays(new Date(), 366))) return { error: "Choose days within the next year." };
  let hours: [number, number] | undefined;
  if (kind === "part" || (kind === "extra" && (fromTime || toTime))) {
    if (!isTime(fromTime) || !isTime(toTime)) return { error: "Choose both times." };
    // "Until midnight" is written 00:00.
    hours = [toMinutes(fromTime), toMinutes(toTime) || DAY];
    if (hours[1] <= hours[0]) return { error: "The end time must be after the start time." };
  }

  const result = await tx((s): { error: string } | { moved: number; name: string; self: boolean } => {
    const d = doctorFor(s, me, doctorId);
    if (!d) return { error: NOT_YOURS };
    const type = kind === "extra" ? "extra" : "leave";
    let clinicId: number | undefined;
    if (type === "extra") {
      const works = s.clinics.filter((c) => worksAt(d, c.id));
      clinicId = works.length === 1 ? works[0].id : Number(str(fd, "clinicId"));
      if (!works.some((c) => c.id === clinicId)) return { error: "Choose the clinic." };
      if (!usuallyOff(d, fromDate, clinicId!)) return { error: `${fmtDate(fromDate)} is not a usual day off, so ${d.name} is already in.` };
    }
    const same = s.leaves.some((l) => {
      if (l.doctorId !== doctorId || l.kind !== type || l.fromDate > toDate || l.toDate < fromDate || (l.clinicId && l.clinicId !== clinicId)) return false;
      return !hours || l.fromMin === undefined || (l.fromMin < hours[1] && hours[0] < l.toMin!);
    });
    if (same) return { error: "Part of that time is already marked. Remove the old line first." };
    s.leaves.push({ id: nextId(s, "leaves"), doctorId, kind: type, fromDate, toDate, fromMin: hours?.[0], toMin: hours?.[1], clinicId, note: str(fd, "note").slice(0, 120), addedBy: me.name, addedAt: new Date().toISOString() });
    audit(s, { by: me.name, action: type === "extra" ? "Extra day added" : "Leave added", detail: `${d.name}, ${span(fromDate, toDate)}${hours ? `, ${fromTime} to ${toTime}` : ""}` });
    return { moved: type === "leave" ? toMove(s, doctorId).filter((x) => x.date >= fromDate && x.date <= toDate).length : 0, name: d.name, self: d.id === me.id };
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/", "layout");
  await flash(
    result.moved ? `Saved. ${result.moved} ${result.moved === 1 ? "visit is" : "visits are"} booked in that time and must be moved.` : kind === "extra" ? "Extra day saved. It can be booked now." : "Leave saved. Nobody can book that time now.",
    result.moved ? "warning" : "success"
  );
  return { done: Date.now() };
}

/** Takes a line away. One that has already begun ends yesterday, so the past stays as it was. */
export async function removeLeave(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const me = await authorize(["leave", "clinicalWrite"]);
  const id = Number(str(fd, "leaveId"));
  const today = isoDay();
  const err = await tx((s) => {
    const l = s.leaves.find((x) => x.id === id);
    if (!l || l.toDate < today) return "That line is no longer there.";
    const d = doctorFor(s, me, l.doctorId);
    if (!d) return NOT_YOURS;
    if (l.fromDate < today) l.toDate = isoDay(addDays(new Date(), -1));
    else s.leaves = s.leaves.filter((x) => x !== l);
    audit(s, { by: me.name, action: l.kind === "extra" ? "Extra day removed" : "Leave removed", detail: `${d.name}, ${span(l.fromDate, l.toDate)}` });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/", "layout");
  await flash("Removed.");
  return { done: Date.now() };
}

/** The weekdays a doctor is usually not in, for each clinic. */
export async function saveDaysOff(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const me = await authorize(["leave", "clinicalWrite"]);
  const doctorId = Number(str(fd, "doctorId"));
  const result = await tx((s): { error: string } | { moved: number } => {
    const d = doctorFor(s, me, doctorId);
    if (!d) return { error: NOT_YOURS };
    // Only the clinics on this form change; the others keep their days.
    const next = { ...d.weeklyOff };
    for (const c of s.clinics.filter((x) => worksAt(d, x.id))) {
      if (!fd.has(`shown-${c.id}`)) continue;
      const days = [...new Set(fd.getAll(`off-${c.id}`).map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).sort();
      if (days.length) next[c.id] = days;
      else delete next[c.id];
    }
    d.weeklyOff = Object.keys(next).length ? next : undefined;
    audit(s, { by: me.name, action: "Usual days off saved", detail: d.name });
    return { moved: toMove(s, doctorId).length };
  });
  if ("error" in result) return { error: result.error };
  revalidatePath("/", "layout");
  await flash(result.moved ? `Saved. ${result.moved} booked ${result.moved === 1 ? "visit" : "visits"} must be moved.` : "Usual days off saved.", result.moved ? "warning" : "success");
  return { done: Date.now() };
}
