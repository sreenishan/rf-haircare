"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { APP_CODE_TRIES, appCodeWorks } from "@/lib/app-code";
import { authorizePatient, endAllSessions, startSession } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { CONSENT_LABEL, HOME_VIEW, VIEW_LABEL, homeViews } from "@/lib/constants";
import { activePlan, dosesDue, hasConsent } from "@/lib/hair";
import { awayForPatient } from "@/lib/leave";
import { failPath, readIntake, storeUploadedPhoto } from "@/lib/writes";
import { fmtDate, isoDay, str } from "@/lib/utils";
import type { ConsentPurpose, PhotoView } from "@/lib/types";
import type { FormResult } from "@/components/ui/side-panel";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

/** One-tap dose log. Only doses due today under the active plan can be logged. */
export async function logDose(fd: FormData) {
  const { patientId } = await authorizePatient();
  const item = str(fd, "item");
  const time = str(fd, "time");
  const back = str(fd, "back") === "/app" ? "/app" : "/app/doses";
  const s0 = await db();
  const plan = activePlan(s0, patientId);
  if (!plan) fail(back, "You have no active plan.");
  const today = new Date();
  if (!dosesDue(plan, today).some((d) => d.itemName === item && d.time === time)) fail(back, "That dose is not due today.");
  const date = isoDay(today);
  const undo = str(fd, "undo") === "1";
  await tx((s) => {
    const existing = s.doseLogs.find((l) => l.patientId === patientId && l.date === date && l.itemName === item && l.time === time);
    if (undo) s.doseLogs = s.doseLogs.filter((l) => l !== existing);
    else if (!existing) s.doseLogs.push({ id: nextId(s, "doseLogs"), patientId, planId: plan.id, itemName: item, date, time, loggedAt: new Date().toISOString() });
  });
  // The ring and the list stay where they are; only an old error needs a fresh address.
  revalidatePath("/app", "layout");
  if (str(fd, "clear") === "1") redirect(back);
}

export async function savePatientPhoto(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const view = str(fd, "view") as PhotoView;
  const s0 = await db();
  const p = s0.patients.find((x) => x.id === patientId)!;
  const back = `/app/photos/capture?view=${view}`;
  if (!homeViews(p.pattern).includes(view)) fail("/app/photos", "That view is not part of your monthly photos.");
  if (!hasConsent(s0, patientId, "clinical_record")) fail("/app/photos", "You have withdrawn consent for your clinical record, so photos can't be stored.");
  const stored = await storeUploadedPhoto(fd, patientId);
  if (!stored.ok) fail(back, stored.error);
  await tx((s) => {
    s.photos.push({ id: nextId(s, "photos"), patientId, view, source: "home", takenAt: new Date().toISOString(), takenBy: user.name, file: stored.file, quality: stored.quality, alignment: stored.alignment });
    audit(s, { by: user.name, action: "Home photo sent", patientId, detail: VIEW_LABEL[view] });
  });
  revalidatePath("/app");
  const cycleStart = Date.now() - s0.settings.homePhotoIntervalDays * 86_400_000;
  const s = await db();
  const remaining = homeViews(p.pattern).filter(
    (v) => !s.photos.some((ph) => ph.patientId === patientId && ph.source === "home" && ph.view === v && new Date(ph.takenAt).getTime() > cycleStart)
  );
  if (remaining.length) {
    await flash(`Photo sent. Next: ${HOME_VIEW[remaining[0]]?.label ?? VIEW_LABEL[remaining[0]]}.`);
    redirect(`/app/photos/capture?view=${remaining[0]}`);
  }
  await flash("All this month's photos are with your doctor. Thank you.");
  redirect("/app/photos");
}

export async function submitPatientIntake(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user, patientId } = await authorizePatient();
  const answers = readIntake(fd);
  if (!answers.chiefConcern || !answers.onset || !answers.duration) return { error: "Please answer the questions marked *." };
  await tx((s) => {
    s.intakes.push({ id: nextId(s, "intakes"), patientId, source: "app", submittedAt: new Date().toISOString(), answers });
    audit(s, { by: user.name, action: "Questionnaire submitted", patientId, detail: "From the patient app" });
  });
  await flash("Thank you. Your doctor will read this before your visit.");
  redirect("/app");
}

export async function setPatientConsent(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const purpose = str(fd, "purpose") as ConsentPurpose;
  const give = str(fd, "give") === "1";
  if (!["clinical_record", "teaching", "research"].includes(purpose)) fail("/app/privacy", "Unknown purpose.");
  if (give && purpose === "clinical_record") fail("/app/privacy", "Your clinic records clinical-record consent with a signed form at your visit.");
  await tx((s) => {
    const active = s.consents.find((c) => c.patientId === patientId && c.purpose === purpose && !c.revokedAt);
    if (give && !active) s.consents.push({ id: nextId(s, "consents"), patientId, purpose, grantedAt: new Date().toISOString(), recordedBy: user.name, method: "patient_app" });
    if (!give && active) active.revokedAt = new Date().toISOString();
    audit(s, { by: user.name, action: give ? "Consent given in app" : "Consent withdrawn in app", patientId, detail: CONSENT_LABEL[purpose] });
  });
  revalidatePath("/app/privacy");
  await flash(give ? "Consent given. You can withdraw it at any time." : "Consent withdrawn.");
  redirect("/app/privacy");
}

export async function requestErasure(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const reason = str(fd, "reason");
  if (fd.get("understand") !== "on") fail("/app/privacy", "Please confirm you have read what erasure means.");
  await tx((s) => {
    if (s.erasureRequests.some((r) => r.patientId === patientId && r.status === "pending")) return;
    s.erasureRequests.push({ id: nextId(s, "erasureRequests"), patientId, patientName: user.name, requestedAt: new Date().toISOString(), reason: reason.slice(0, 500) || "No reason given", status: "pending" });
    audit(s, { by: user.name, action: "Erasure requested", patientId, detail: "From the patient app" });
  });
  revalidatePath("/app/privacy");
  await flash("Request sent to the clinic. You will hear back within 30 days.");
  redirect("/app/privacy");
}

export async function placeOrder(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const products = (await db()).templates.products;
  const items = products
    .map((p, i) => ({ name: p.name, price: p.price, qty: Math.max(0, Math.min(10, Math.floor(Number(str(fd, `q${i}`)) || 0))) }))
    .filter((i) => i.qty > 0);
  if (!items.length) fail("/app/shop", "Choose at least one product.");
  await tx((s) => {
    s.orders.push({ id: nextId(s, "orders"), patientId, items, createdAt: new Date().toISOString(), status: "placed" });
    audit(s, { by: user.name, action: "Product order placed", patientId, detail: items.map((i) => `${i.qty} × ${i.name}`).join(", ") });
  });
  revalidatePath("/app/shop");
  await flash("Order placed. Collect and pay at the clinic when it's ready.");
  redirect("/app/shop");
}

/** The patient books (moves) their own next session within the next 60 days. */
export async function bookOwnSession(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const id = Number(str(fd, "sessionId"));
  const date = str(fd, "date");
  const time = str(fd, "time");
  const d = new Date(`${date}T${time}:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(1[0-9]|09):(00|30)$/.test(time) || Number.isNaN(d.getTime())) fail("/app/shop", "Choose a date and a clinic slot.");
  if (d.getTime() < Date.now() + 3_600_000 || d.getTime() > Date.now() + 60 * 86_400_000) fail("/app/shop", "Choose a time from tomorrow up to 60 days ahead.");
  const gone = awayForPatient(await db(), patientId, date, time, 45);
  if (gone) fail("/app/shop", gone);
  await tx((s) => {
    const x = s.treatmentSessions.find((t) => t.id === id && t.patientId === patientId && t.status !== "done");
    if (!x) return;
    x.scheduledAt = d.toISOString();
    x.status = "scheduled";
    audit(s, { by: user.name, action: "Session booked in app", patientId, detail: `Session ${x.number} on ${date} ${time}` });
  });
  revalidatePath("/app");
  await flash(`Session booked for ${fmtDate(d)} at ${time}.`);
  redirect("/app/shop");
}

export async function requestOnlineReview(fd: FormData) {
  const { user, patientId } = await authorizePatient();
  const id = Number(str(fd, "reviewId"));
  await tx((s) => {
    const r = s.reviews.find((x) => x.id === id && x.patientId === patientId && x.status === "scheduled");
    if (!r) return;
    r.mode = "online";
    r.bookedBy = "patient";
    audit(s, { by: user.name, action: "Switched review to online", patientId, detail: r.label });
  });
  revalidatePath("/app/reviews");
  await flash("Your review is now an online video review at the same time.");
  redirect("/app/reviews");
}

/** Activation from the QR shown at the clinic: code plus the mobile number's last four digits. */
export async function activateApp(fd: FormData) {
  const code = str(fd, "code").toUpperCase();
  const last4 = str(fd, "last4");
  const back = `/activate?code=${encodeURIComponent(code)}`;
  if (fd.get("notice") !== "on") fail(back, "Please read and accept the privacy notice to continue.");
  const s0 = await db();
  const p = s0.patients.find((x) => x.appCode && x.appCode === code && appCodeWorks(x));
  if (!p) fail(back, "This QR code has expired or was already used. Ask the clinic for a new one.");
  if (!/^\d{4}$/.test(last4)) fail(back, "Enter the last 4 digits of your mobile number.");
  const returning = Boolean(p.appActivatedAt);
  // Checked again inside the write, so a code works once and wrong tries always count.
  const userId = await tx((s) => {
    const pat = s.patients.find((x) => x.id === p.id);
    if (!pat || pat.appCode !== code || !appCodeWorks(pat)) return "expired" as const;
    if (!pat.phone.endsWith(last4)) {
      pat.appCodeTries += 1;
      return pat.appCodeTries >= APP_CODE_TRIES ? ("locked" as const) : ("wrong" as const);
    }
    pat.appActivatedAt ??= new Date().toISOString();
    pat.appCode = undefined;
    pat.appCodeAt = undefined;
    pat.appCodeTries = 0;
    let u = s.users.find((x) => x.patientId === pat.id);
    if (!u) {
      u = { id: nextId(s, "users"), username: `patient${pat.id}`, name: pat.name, role: "patient", title: "Patient", patientId: pat.id, active: true, createdAt: new Date().toISOString() };
      s.users.push(u);
    }
    audit(s, { by: pat.name, action: returning ? "Patient app signed in with a new QR code" : "Patient app activated", patientId: pat.id, detail: "Privacy notice accepted" });
    return u.id;
  });
  if (userId === "expired") fail(back, "This QR code has expired or was already used. Ask the clinic for a new one.");
  if (userId === "locked") fail(back, "Too many wrong tries. Ask the clinic for a new QR code.");
  if (userId === "wrong") fail(back, "Those digits don't match the mobile number the clinic has.");
  // A new code often means a new or lost phone, so older sign-ins end.
  await endAllSessions(userId);
  await startSession(userId, "patient");
  const hasIntake = (await db()).intakes.some((i) => i.patientId === p.id);
  await flash(returning ? "Welcome back. You're signed in on this phone." : "Welcome. Your plan, reminders and reviews are now in the app.");
  redirect(hasIntake ? "/app" : "/app/questionnaire");
}
