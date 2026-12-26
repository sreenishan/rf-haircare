"use server";

import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { removePhotos } from "@/lib/photo-storage";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { CONSENT_LABEL } from "@/lib/constants";
import { hasConsent } from "@/lib/hair";
import { failPath } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { ConsentPurpose, Store } from "@/lib/types";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

const PURPOSES: ConsentPurpose[] = ["clinical_record", "teaching", "research"];

export async function grantConsent(fd: FormData) {
  const user = await authorize("consents");
  const patientId = Number(str(fd, "patientId"));
  const purpose = str(fd, "purpose") as ConsentPurpose;
  const back = `/patients/${patientId}/consents`;
  if (!PURPOSES.includes(purpose)) fail(back, "Unknown consent purpose.");
  if (fd.get("signed") !== "on") fail(back, "Confirm the patient has signed the consent form for this purpose.");
  await tx((s) => {
    if (s.consents.some((c) => c.patientId === patientId && c.purpose === purpose && !c.revokedAt)) return;
    s.consents.push({ id: nextId(s, "consents"), patientId, purpose, grantedAt: new Date().toISOString(), recordedBy: user.name, method: "in_clinic_signed" });
    audit(s, { by: user.name, action: "Consent recorded", patientId, detail: CONSENT_LABEL[purpose] });
  });
  revalidatePath(back);
  await flash(`${CONSENT_LABEL[purpose]} consent recorded.`);
  redirect(back);
}

export async function revokeConsent(fd: FormData) {
  const user = await authorize("consents");
  const patientId = Number(str(fd, "patientId"));
  const id = Number(str(fd, "consentId"));
  const back = `/patients/${patientId}/consents`;
  await tx((s) => {
    const c = s.consents.find((x) => x.id === id && x.patientId === patientId && !x.revokedAt);
    if (!c) return;
    c.revokedAt = new Date().toISOString();
    audit(s, { by: user.name, action: "Consent withdrawn", patientId, detail: `${CONSENT_LABEL[c.purpose]}, at the patient's request` });
  });
  revalidatePath(back);
  await flash("Consent withdrawn. It applies from now on.");
  redirect(back);
}

const EXPORT_PURPOSES = {
  own_copy: { label: "Patient's own copy", needs: "clinical_record" as ConsentPurpose, needsSetting: false },
  referral: { label: "Referral to another doctor", needs: "clinical_record" as ConsentPurpose, needsSetting: true },
  teaching: { label: "Teaching (de-identified)", needs: "teaching" as ConsentPurpose, needsSetting: true },
};

/**
 * Every export is checked against consent and clinic policy, then logged
 * before the printable report opens. There is no social-media sharing.
 */
export async function exportReport(fd: FormData) {
  const user = await authorize("export");
  const patientId = Number(str(fd, "patientId"));
  const view = str(fd, "view");
  const a = Number(str(fd, "a"));
  const b = Number(str(fd, "b"));
  const purposeKey = str(fd, "purpose") as keyof typeof EXPORT_PURPOSES;
  const back = `/patients/${patientId}/photos/export?view=${view}&a=${a}&b=${b}`;
  const s0 = await db();
  const purpose = EXPORT_PURPOSES[purposeKey];
  if (!purpose) fail(back, "Choose why the report is being exported.");
  if (purpose.needsSetting && !s0.settings.exportsEnabled) fail(back, "Exports other than the patient's own copy are off in Clinic Settings.");
  if (!hasConsent(s0, patientId, purpose.needs)) fail(back, `The patient has not given ${CONSENT_LABEL[purpose.needs].toLowerCase()} consent.`);
  const pa = s0.photos.find((p) => p.id === a && p.patientId === patientId);
  const pb = s0.photos.find((p) => p.id === b && p.patientId === patientId);
  if (!pa || !pb) fail(back, "Choose two photos of this patient.");
  const logId = await tx((s) => {
    const id = nextId(s, "exportLog");
    s.exportLog.unshift({ id, patientId, what: `Progress report (${view.replace("_", " ")})`, purpose: purpose.label, by: user.name, at: new Date().toISOString() });
    audit(s, { by: user.name, action: "Report exported", patientId, detail: purpose.label });
    return id;
  });
  redirect(`/print/report/${patientId}?view=${view}&a=${a}&b=${b}&log=${logId}`);
}


/**
 * Completes an erasure request. "App data" removes what the patient gave
 * through the app; "full" also removes the clinical record where no legal
 * retention duty applies. Billing rows stay, anonymised, for tax records.
 */
export async function completeErasure(fd: FormData) {
  const user = await authorize("compliance");
  const id = Number(str(fd, "requestId"));
  const scope = str(fd, "scope");
  const note = str(fd, "note");
  const back = "/compliance?tab=erasure";
  if (!["app", "full"].includes(scope)) fail(back, "Choose what to erase.");
  if (fd.get("confirm") !== "on") fail(back, "Tick the confirmation: erasure cannot be undone.");
  // Photo files are removed after the records are erased and committed.
  const files = await tx((s, sql) => {
    const r = s.erasureRequests.find((x) => x.id === id && x.status === "pending");
    if (!r) return [] as string[];
    const pid = r.patientId;
    const home = s.photos.filter((p) => p.patientId === pid && (scope === "full" || p.source === "home")).map((p) => p.id);
    const erasedFiles = s.photos.filter((p) => home.includes(p.id) && p.file).map((p) => p.file);
    s.photos = s.photos.filter((p) => !home.includes(p.id));
    s.releases = s.releases.filter((x) => x.patientId !== pid);
    s.doseLogs = s.doseLogs.filter((x) => x.patientId !== pid);
    // Older dose logs are not in the snapshot: remove them directly.
    sql("DELETE FROM dose_logs WHERE patient_id = $1", [pid]);
    // Questions and their photos came from the app. A doctor's answer is part of the clinical record.
    const asked = s.questions.filter((x) => x.patientId === pid);
    erasedFiles.push(...asked.flatMap((x) => x.photos));
    s.questions = s.questions.filter((x) => x.patientId !== pid || (scope === "app" && x.answer));
    for (const x of asked) Object.assign(x, { body: "Erased", photos: [] });
    // The weekly answers came from the app.
    s.hairChecks = s.hairChecks.filter((x) => x.patientId !== pid);
    s.intakes = s.intakes.filter((x) => !(x.patientId === pid && (scope === "full" || x.source === "app")));
    s.orders = s.orders.filter((x) => !(x.patientId === pid && x.status !== "collected"));
    s.consents.filter((c) => c.patientId === pid && !c.revokedAt && (scope === "full" || c.purpose !== "clinical_record")).forEach((c) => (c.revokedAt = new Date().toISOString()));
    // Removing the patient's login also ends its sessions (ON DELETE CASCADE).
    s.users = s.users.filter((u) => u.patientId !== pid);
    // The first-visit booking holds the same personal details.
    s.appointments = s.appointments.filter((a) => a.patientId !== pid);
    s.queue = s.queue.filter((x) => x.patientId !== pid);
    sql("DELETE FROM clinic_queue WHERE patient_id = $1", [pid]);
    const p = s.patients.find((x) => x.id === pid);
    if (p) {
      p.appActivatedAt = undefined;
      p.appCode = undefined;
      if (scope === "full") {
        s.caseSheets = s.caseSheets.filter((x) => x.patientId !== pid);
        s.gradings = s.gradings.filter((x) => x.patientId !== pid);
        s.plans = s.plans.filter((x) => x.patientId !== pid);
        s.reviews = s.reviews.filter((x) => x.patientId !== pid);
        s.followUps = s.followUps.filter((x) => x.patientId !== pid);
        s.treatmentSessions = s.treatmentSessions.filter((x) => x.patientId !== pid);
        p.name = `Erased patient ${p.id}`;
        p.phone = "";
        p.city = "";
        p.abhaNumber = undefined;
        p.status = "erased";
        s.exportLog.filter((x) => x.patientId === pid).forEach((x) => (x.what = "Erased record"));
        s.audit.filter((x) => x.patientId === pid).forEach((x) => (x.detail = "Erased"));
        sql("UPDATE export_log SET what = 'Erased record' WHERE patient_id = $1", [pid]);
        sql("UPDATE audit_log SET detail = 'Erased' WHERE patient_id = $1", [pid]);
      }
    }
    r.status = "completed";
    r.closedAt = new Date().toISOString();
    r.closedBy = user.name;
    r.note = `${scope === "full" ? "Full erasure" : "App data and home photos erased; clinical record retained"}${note ? `. ${note}` : ""}`;
    if (scope === "full") r.patientName = `Erased patient ${pid}`;
    audit(s, { by: user.name, action: "Erasure completed", detail: r.note });
    return erasedFiles;
  });
  try {
    await removePhotos(files);
  } catch (e) {
    console.error("[erasure] photo files not removed", e instanceof Error ? e.message : e);
    await flash("Records erased, but some photo files could not be removed. Run the erasure again or check storage.", "warning");
    redirect(back);
  }
  revalidatePath("/compliance");
  await flash("Erasure completed and recorded.");
  redirect(back);
}

export async function rejectErasure(fd: FormData) {
  const user = await authorize("compliance");
  const id = Number(str(fd, "requestId"));
  const note = str(fd, "note");
  const back = "/compliance?tab=erasure";
  if (note.length < 10) fail(back, "Give the patient a clear reason, such as the legal retention duty that applies.");
  await tx((s) => {
    const r = s.erasureRequests.find((x) => x.id === id && x.status === "pending");
    if (!r) return;
    r.status = "rejected";
    r.closedAt = new Date().toISOString();
    r.closedBy = user.name;
    r.note = note.slice(0, 500);
    audit(s, { by: user.name, action: "Erasure declined", patientId: r.patientId, detail: note });
  });
  revalidatePath("/compliance");
  await flash("Request closed with your reason.");
  redirect(back);
}

export async function reportBreach(fd: FormData) {
  const user = await authorize("compliance");
  const back = "/compliance?tab=breach";
  const title = str(fd, "title");
  const detected = str(fd, "detectedAt");
  const affected = Number(str(fd, "affected"));
  const d = new Date(detected);
  if (title.length < 5) fail(back, "Describe the incident in a short title.");
  if (!detected || Number.isNaN(d.getTime()) || d > new Date()) fail(back, "Enter when the incident was detected (not in the future).");
  if (!Number.isInteger(affected) || affected < 0) fail(back, "Enter the number of patients affected (0 if unknown yet).");
  await tx((s) => {
    s.breachReports.unshift({ id: nextId(s, "breachReports"), title: title.slice(0, 120), detectedAt: d.toISOString(), description: str(fd, "description").slice(0, 2000), affectedPatients: affected, reportedBy: user.name, status: "open" });
    audit(s, { by: user.name, action: "Breach logged", detail: title });
  });
  revalidatePath("/compliance");
  await flash("Incident logged. CERT-In expects a report within six hours of detection.", "warning");
  redirect(back);
}

export async function updateBreach(fd: FormData) {
  const user = await authorize("compliance");
  const id = Number(str(fd, "breachId"));
  const step = str(fd, "step");
  const back = "/compliance?tab=breach";
  if (!["certIn", "board", "patients", "close"].includes(step)) fail(back, "Unknown step.");
  await tx((s) => {
    const b = s.breachReports.find((x) => x.id === id);
    if (!b || b.status === "closed") return;
    const now = new Date().toISOString();
    if (step === "certIn") b.certInReportedAt = now;
    if (step === "board") b.boardNotifiedAt = now;
    if (step === "patients") b.patientsNotifiedAt = now;
    if (step === "close") b.status = "closed";
    audit(s, { by: user.name, action: "Breach step recorded", detail: `${b.title}: ${step}` });
  });
  revalidatePath("/compliance");
  await flash("Recorded.");
  redirect(back);
}
