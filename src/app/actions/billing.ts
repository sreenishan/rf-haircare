"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { packagePaid } from "@/lib/hair";
import { failPath } from "@/lib/writes";
import { awayForPatient, nextDayIn } from "@/lib/leave";
import { inr, isoDay, str } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

function when(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Sells a package from the clinic's templates and books every session. */
export async function createPackage(fd: FormData) {
  const user = await authorize("packages");
  const patientId = Number(str(fd, "patientId"));
  const back = `/patients/${patientId}/sessions`;
  const s0 = await db();
  const t = s0.templates.packages.find((x) => x.name === str(fd, "template"));
  const first = when(str(fd, "firstDate"), str(fd, "firstTime") || "16:00");
  const advance = Number(str(fd, "advance") || 0);
  const mode = str(fd, "mode") as "Cash" | "UPI" | "Card";
  if (!s0.patients.some((p) => p.id === patientId && p.status === "active")) fail(back, "Packages can be sold only to active hair patients.");
  if (!t) fail(back, "Choose a package.");
  if (!first) fail(back, "Choose the date and time of the first session.");
  if (!Number.isInteger(advance) || advance < 0 || advance > t.price) fail(back, `Advance must be between ₹0 and ${inr(t.price)}.`);
  if (advance > 0 && !["Cash", "UPI", "Card"].includes(mode)) fail(back, "Choose how the advance was paid.");

  const time = str(fd, "firstTime") || "16:00";
  const gone = awayForPatient(s0, patientId, isoDay(first), time, 45);
  if (gone) fail(back, gone);

  await tx((s) => {
    const id = nextId(s, "packages");
    s.packages.push({
      id,
      patientId,
      name: t.name,
      sessionType: t.sessionType,
      totalSessions: t.sessions,
      price: t.price,
      createdAt: new Date().toISOString(),
      createdBy: user.name,
      payments: advance > 0 ? [{ id: nextId(s, "payments"), amount: advance, mode, paidAt: new Date().toISOString(), receivedBy: user.name }] : [],
      status: "active",
      invoiceNo: `RFH/HS/${2400 + id}`,
    });
    for (let n = 1; n <= t.sessions; n++) {
      const d = new Date(first);
      d.setDate(d.getDate() + (n - 1) * t.intervalDays);
      s.treatmentSessions.push({ id: nextId(s, "treatmentSessions"), patientId, packageId: id, number: n, scheduledAt: when(nextDayIn(s, patientId, isoDay(d), time, 45), time)!.toISOString(), status: "scheduled", consentSigned: false, notes: "" });
    }
    audit(s, { by: user.name, action: "Package sold", patientId, detail: `${t.name}, ${inr(t.price)}, advance ${inr(advance)}` });
  });
  revalidatePath(back);
  await flash(`${t.name} sold and ${t.sessions} sessions booked.`);
  redirect(back);
}

export async function recordPayment(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("billing");
  const packageId = Number(str(fd, "packageId"));
  const amount = Number(str(fd, "amount"));
  const mode = str(fd, "mode") as "Cash" | "UPI" | "Card";
  const pkg = (await db()).packages.find((p) => p.id === packageId);
  if (!pkg) return { error: "This package was not found." };
  const due = pkg.price - packagePaid(pkg);
  if (!Number.isInteger(amount) || amount <= 0) return { error: "Enter the amount in whole rupees." };
  if (amount > due) return { error: due > 0 ? `Only ${inr(due)} is still due on this package.` : "This package is already paid in full." };
  if (!["Cash", "UPI", "Card"].includes(mode)) return { error: "Choose how it was paid." };
  await tx((s) => {
    const p = s.packages.find((x) => x.id === packageId)!;
    p.payments.push({ id: nextId(s, "payments"), amount, mode, paidAt: new Date().toISOString(), receivedBy: user.name });
    audit(s, { by: user.name, action: "Payment received", patientId: p.patientId, detail: `${inr(amount)} by ${mode} on ${p.invoiceNo}` });
  });
  revalidatePath("/billing");
  revalidatePath(`/patients/${pkg.patientId}/sessions`);
  await flash(`${inr(amount)} received by ${mode}.`);
  return { done: Date.now() };
}

/** Logs a session as done: consent must be signed and a note written. */
export async function completeSession(fd: FormData) {
  const user = await authorize("sessions");
  const id = Number(str(fd, "sessionId"));
  const back = str(fd, "back") || "/sessions";
  const notes = str(fd, "notes");
  if (fd.get("consent") !== "on") fail(back, "Confirm the signed procedure consent before logging the session.");
  if (notes.length < 5) fail(back, "Write a short session note (volume, technique, tolerance).");
  await tx((s) => {
    const x = s.treatmentSessions.find((t) => t.id === id);
    if (!x || x.status !== "scheduled") return;
    x.status = "done";
    x.consentSigned = true;
    x.notes = notes.slice(0, 1000);
    x.doneAt = new Date().toISOString();
    x.doneBy = user.name;
    const pkg = s.packages.find((p) => p.id === x.packageId)!;
    const done = s.treatmentSessions.filter((t) => t.packageId === pkg.id && t.status === "done").length;
    if (done >= pkg.totalSessions) pkg.status = "completed";
    audit(s, { by: user.name, action: "Session logged", patientId: x.patientId, detail: `${pkg.sessionType} session ${x.number}` });
  });
  revalidatePath(back);
  await flash("Session logged.");
  redirect(back);
}

export async function updateSession(fd: FormData) {
  const user = await authorize("sessions");
  const id = Number(str(fd, "sessionId"));
  const back = str(fd, "back") || "/sessions";
  const op = str(fd, "op");
  if (op === "reschedule") {
    const d = when(str(fd, "date"), str(fd, "time"));
    if (!d) fail(back, "Choose a valid date and time.");
    const s0 = await db();
    const gone = awayForPatient(s0, s0.treatmentSessions.find((t) => t.id === id)?.patientId ?? 0, isoDay(d), str(fd, "time"), 45);
    if (gone) fail(back, gone);
    await tx((s) => {
      const x = s.treatmentSessions.find((t) => t.id === id);
      if (!x || x.status === "done") return;
      const old = x.scheduledAt;
      x.scheduledAt = d.toISOString();
      x.status = "scheduled";
      audit(s, { by: user.name, action: "Session rescheduled", patientId: x.patientId, detail: `${old} → ${x.scheduledAt}` });
    });
    await flash("Session rescheduled.");
  } else if (op === "missed") {
    await tx((s) => {
      const x = s.treatmentSessions.find((t) => t.id === id);
      if (!x || x.status !== "scheduled") return;
      x.status = "missed";
      audit(s, { by: user.name, action: "Session missed", patientId: x.patientId, detail: `Session ${x.number}` });
    });
    await flash("Marked as missed. Reschedule it from the patient's sessions.", "warning");
  } else {
    fail(back, "Unknown action.");
  }
  revalidatePath(back);
  redirect(back);
}

/** Moves a product order on: ready to collect, then collected and paid. A finished order stays as it is. */
export async function updateOrder(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("billing");
  const id = Number(str(fd, "orderId"));
  const status = str(fd, "status");
  const mode = str(fd, "mode");
  if (status !== "ready" && status !== "collected" && status !== "cancelled") return { error: "Unknown order status." };
  if (status === "collected" && !["Cash", "UPI", "Card"].includes(mode)) return { error: "Choose how the order was paid." };
  const error = await tx((s) => {
    const o = s.orders.find((x) => x.id === id);
    if (!o) return "This order was not found.";
    if (o.status !== (status === "collected" ? "ready" : "placed")) return "Someone already changed this order. Reload the page to see it.";
    o.status = status;
    if (status === "collected") o.paidMode = mode as "Cash" | "UPI" | "Card";
    audit(s, { by: user.name, action: `Order ${status}`, patientId: o.patientId, detail: `Order ${o.id}` });
    return null;
  });
  if (error) return { error };
  revalidatePath("/billing");
  await flash(status === "ready" ? "Order marked ready. The patient sees it in the app." : status === "collected" ? "Order collected and paid." : "Order cancelled.");
  return { done: Date.now() };
}
