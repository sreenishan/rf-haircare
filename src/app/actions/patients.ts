"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, nextId, tx, db } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { similarPatients } from "@/lib/duplicates";
import { newUhid, worksAt } from "@/lib/clinics";
import { CHOOSE_CLINIC, clinicFrom } from "@/lib/clinic-pick";
import { flash } from "@/lib/flash";
import { bookStandardReviews, failPath, readIntake } from "@/lib/writes";
import { num, str } from "@/lib/utils";
import type { Patient } from "@/lib/types";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

export async function enrolPatient(fd: FormData) {
  const user = await authorize("enrol");
  const referralId = Number(str(fd, "referralId")) || undefined;
  const appointmentId = Number(str(fd, "appointmentId")) || undefined;
  const back = referralId ? `/patients/new?referral=${referralId}` : appointmentId ? `/patients/new?appointment=${appointmentId}` : "/patients/new";
  const name = str(fd, "name");
  const age = num(fd, "age");
  const sex = str(fd, "sex") as Patient["sex"];
  const phone = str(fd, "phone").replace(/\D/g, "");
  const city = str(fd, "city");
  const pattern = str(fd, "pattern") as Patient["pattern"];
  const doctorId = Number(str(fd, "doctorId"));
  const abha = str(fd, "abha");
  const source = (referralId ? "skin_referral" : str(fd, "source") || "walk_in") as Patient["source"];

  if (name.length < 2) fail(back, "Enter the patient's full name.");
  if (!Number.isInteger(age) || age < 1 || age > 110) fail(back, "Enter an age between 1 and 110.");
  if (!["M", "F", "O"].includes(sex)) fail(back, "Choose the patient's sex.");
  if (!/^[6-9]\d{9}$/.test(phone)) fail(back, "Enter a 10-digit Indian mobile number.");
  if (!["male", "female", "patchy"].includes(pattern)) fail(back, "Choose the hair loss pattern.");
  const s0 = await db();
  // Someone with a booking or a referral stays at the clinic it was made for.
  const clinicId = s0.appointments.find((a) => a.id === appointmentId)?.clinicId ?? s0.skinReferrals.find((r) => r.id === referralId)?.clinicId ?? clinicFrom(fd, s0);
  if (!clinicId) fail(back, CHOOSE_CLINIC);
  if (!s0.users.some((u) => u.id === doctorId && u.role === "doctor" && u.active && worksAt(u, clinicId))) fail(back, "Choose a doctor who works at this clinic.");
  if (abha && !/^\d{2}-\d{4}-\d{4}-\d{4}$/.test(abha)) fail(back, "ABHA number must look like 91-1234-5678-9012.");
  // Someone who signed up in the app already has a record: never make a second one.
  if (appointmentId && s0.appointments.some((a) => a.id === appointmentId && a.patientId)) fail("/appointments", "This person already has a patient record. Open their visit and choose Start care.");
  if (fd.get("consentClinical") !== "on") fail(back, "Record the patient's consent for the clinical record before enrolling.");

  const notDuplicate = fd.get("notDuplicate") === "on";
  const added = await tx((s): { error: string } | { id: number } => {
    // Checked inside the lock, so two people at two desks can't add the same person.
    const same = similarPatients(s, { name, phone, age, abha })[0];
    if (same?.why === "abha") return { error: `This ABHA number already belongs to ${same.name}, ${same.uhid}.` };
    const elsewhere = abha && s.all?.patients.find((p) => p.abhaNumber === abha && p.status !== "erased");
    if (elsewhere) return { error: "This ABHA number belongs to a patient of another clinic. Ask the clinic owner to move that record here." };
    if (same && !notDuplicate) return { error: `${name} may already be a patient: ${same.name}, ${same.uhid}. Check that record first.` };
    const id = nextId(s, "patients");
    const now = new Date();
    const referral = referralId ? s.skinReferrals.find((r) => r.id === referralId && r.status === "pending") : undefined;
    s.patients.push({
      id,
      clinicId,
      uhid: referral?.uhid ?? newUhid(s, clinicId, now),
      name,
      age,
      sex,
      phone,
      city,
      source,
      doctorId,
      enrolledAt: now.toISOString(),
      status: "active",
      abhaNumber: abha || undefined,
      appCodeTries: 0,
      pattern,
    });
    if (referral) {
      referral.status = "enrolled";
      referral.patientId = id;
    }
    const appt = appointmentId ? s.appointments.find((a) => a.id === appointmentId && (a.status === "arrived" || a.status === "booked")) : undefined;
    if (appt) {
      appt.status = "enrolled";
      appt.patientId = id;
      appt.arrivedAt ??= now.toISOString();
    }
    s.consents.push({ id: nextId(s, "consents"), patientId: id, purpose: "clinical_record", grantedAt: now.toISOString(), recordedBy: user.name, method: "in_clinic_signed" });
    if (fd.get("consentTeaching") === "on")
      s.consents.push({ id: nextId(s, "consents"), patientId: id, purpose: "teaching", grantedAt: now.toISOString(), recordedBy: user.name, method: "in_clinic_signed" });
    bookStandardReviews(s, id, now);
    audit(s, { by: user.name, action: "Enrolled hair patient", patientId: id, detail: `${name}, ${referral ? "from Skin referral" : appt ? `from first-visit booking ${appt.id}` : source}` });
    return { id };
  });
  if ("error" in added) fail(back, added.error);
  revalidatePath("/patients");
  await flash(`${name} enrolled. Reviews booked at ${(await db()).templates.reviewWeeks.join(", ")} weeks.`);
  redirect(`/patients/${added.id}`);
}

export async function declineReferral(fd: FormData) {
  const user = await authorize("enrol");
  const id = Number(str(fd, "id"));
  await tx((s) => {
    const r = s.skinReferrals.find((x) => x.id === id);
    if (!r || r.status !== "pending") return;
    r.status = "declined";
    audit(s, { by: user.name, action: "Referral declined", detail: `${r.name}: ${str(fd, "reason") || "Patient not interested"}` });
  });
  revalidatePath("/patients/referrals");
  await flash("Referral marked as declined.");
  redirect("/patients/referrals");
}

export async function saveClinicIntake(fd: FormData) {
  const user = await authorize("enrol");
  const patientId = Number(str(fd, "patientId"));
  const answers = readIntake(fd);
  if (!answers.chiefConcern || !answers.onset || !answers.duration) fail(`/patients/${patientId}/intake?edit=1`, "Chief concern, onset and duration are required.");
  await tx((s) => {
    s.intakes.push({ id: nextId(s, "intakes"), patientId, source: "clinic", submittedAt: new Date().toISOString(), answers });
    audit(s, { by: user.name, action: "Hair intake recorded", patientId, detail: "Recorded at the clinic" });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Hair intake saved.");
  redirect(`/patients/${patientId}/intake`);
}

/** Issues a one-time code shown as a QR: at the first visit, or when a patient needs to get back in. */
export async function issueAppCode(fd: FormData) {
  const user = await authorize("enrol");
  const patientId = Number(str(fd, "patientId"));
  await tx((s) => {
    const p = s.patients.find((x) => x.id === patientId);
    if (!p) return;
    p.appCode = randomBytes(6).toString("hex").toUpperCase();
    p.appCodeAt = new Date().toISOString();
    p.appCodeTries = 0;
    audit(s, { by: user.name, action: p.appActivatedAt ? "New app sign-in code issued" : "App activation code issued", patientId, detail: "QR shown at the clinic" });
  });
  revalidatePath(`/patients/${patientId}`);
  redirect(`/patients/${patientId}?activate=1`);
}

export async function setPatientStatus(fd: FormData) {
  const user = await authorize("clinicalWrite");
  const patientId = Number(str(fd, "patientId"));
  const status = str(fd, "status") as Patient["status"];
  const reason = str(fd, "reason");
  if (!["active", "completed", "discontinued"].includes(status)) fail(`/patients/${patientId}`, "Choose a valid status.");
  if (!reason) fail(`/patients/${patientId}`, "Give a reason for the status change.");
  await tx((s) => {
    const p = s.patients.find((x) => x.id === patientId);
    if (!p) return;
    const old = p.status;
    p.status = status;
    s.plans.filter((pl) => pl.patientId === patientId).forEach((pl) => (pl.active = status === "active" && pl.active));
    audit(s, { by: user.name, action: "Care status changed", patientId, detail: `${old} → ${status}: ${reason}` });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Care status updated.");
  redirect(`/patients/${patientId}`);
}
