"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { failPath } from "@/lib/writes";
import { awayForPatient } from "@/lib/leave";
import { fmtDate, str } from "@/lib/utils";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(new Date(d).getTime());
const validSlot = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** Books an extra review, or rebooks a missed one as a new appointment. */
export async function bookReview(fd: FormData) {
  const user = await authorize("reviews");
  const patientId = Number(str(fd, "patientId"));
  const back = str(fd, "back") || `/patients/${patientId}/reviews`;
  const date = str(fd, "date");
  const slot = str(fd, "slot");
  const mode = str(fd, "mode") === "online" ? "online" : "in_clinic";
  const label = str(fd, "label") || "Review";
  const rebookOf = Number(str(fd, "rebookOf")) || undefined;
  if (!(await db()).patients.some((p) => p.id === patientId && p.status === "active")) fail(back, "Reviews can be booked only for active patients.");
  if (!validDate(date) || date < new Date().toISOString().slice(0, 10)) fail(back, "Choose a date from today onwards.");
  if (!validSlot(slot)) fail(back, "Choose a time.");
  const gone = awayForPatient(await db(), patientId, date, slot);
  if (gone) fail(back, gone);
  await tx((s) => {
    const newId = nextId(s, "reviews");
    s.reviews.push({ id: newId, patientId, label: label.slice(0, 60), dueDate: date, mode, status: "scheduled", slot, bookedBy: "clinic" });
    if (rebookOf) {
      const old = s.reviews.find((r) => r.id === rebookOf && r.patientId === patientId);
      if (old) {
        if (old.status === "scheduled") old.status = "missed";
        old.rebookedAs = newId;
      }
    }
    audit(s, { by: user.name, action: rebookOf ? "Review rebooked" : "Review booked", patientId, detail: `${label}, ${date} ${slot}, ${mode}` });
  });
  revalidatePath(back);
  await flash(`${label} booked for ${fmtDate(date)}, ${slot}.`);
  redirect(back);
}

export async function rescheduleReview(fd: FormData) {
  const user = await authorize("reviews");
  const id = Number(str(fd, "reviewId"));
  const back = str(fd, "back") || "/reviews";
  const date = str(fd, "date");
  const slot = str(fd, "slot");
  const mode = str(fd, "mode");
  if (!validDate(date)) fail(back, "Choose a valid date.");
  if (!validSlot(slot)) fail(back, "Choose a time.");
  const s0 = await db();
  const gone = awayForPatient(s0, s0.reviews.find((x) => x.id === id)?.patientId ?? 0, date, slot);
  if (gone) fail(back, gone);
  await tx((s) => {
    const r = s.reviews.find((x) => x.id === id);
    if (!r || r.status !== "scheduled") return;
    const old = `${r.dueDate} ${r.slot ?? ""}`;
    r.dueDate = date;
    r.slot = slot;
    if (mode === "online" || mode === "in_clinic") r.mode = mode;
    audit(s, { by: user.name, action: "Review rescheduled", patientId: r.patientId, detail: `${old} → ${date} ${slot}` });
  });
  revalidatePath(back);
  await flash("Review moved.");
  redirect(back);
}

export async function closeReview(fd: FormData) {
  const user = await authorize("reviews");
  const id = Number(str(fd, "reviewId"));
  const back = str(fd, "back") || "/reviews";
  const status = str(fd, "status");
  const outcome = str(fd, "outcome");
  if (!["attended", "missed"].includes(status)) fail(back, "Unknown review outcome.");
  if (status === "attended" && user.role !== "doctor") fail(back, "Only the doctor closes a review as attended, with the outcome.");
  if (status === "attended" && outcome.length < 5) fail(back, "Write the review outcome.");
  const target = (await db()).reviews.find((x) => x.id === id);
  if (status === "attended" && target?.mode === "online" && (fd.get("identity") !== "on" || fd.get("teleConsent") !== "on"))
    fail(back, "For an online review, confirm the patient's identity and their consent to a teleconsultation.");
  await tx((s) => {
    const r = s.reviews.find((x) => x.id === id);
    if (!r || r.status !== "scheduled") return;
    r.status = status as "attended" | "missed";
    if (status === "attended") {
      r.attendedAt = new Date().toISOString();
      r.outcome = outcome.slice(0, 1000);
    }
    audit(s, { by: user.name, action: status === "attended" ? "Review attended" : "Review missed", patientId: r.patientId, detail: r.label });
  });
  revalidatePath(back);
  await flash(status === "attended" ? "Review closed with the outcome." : "Review marked missed. Rebook it so the patient stays on plan.", status === "attended" ? "success" : "warning");
  redirect(back);
}
