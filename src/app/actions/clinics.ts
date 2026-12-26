"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { authorize, getCurrentUser, secureCookies } from "@/lib/auth";
import { CLINIC_COOKIE, clinicsOf, worksAt } from "@/lib/clinics";
import { flash } from "@/lib/flash";
import { audit, db, nextId, tx } from "@/lib/store";
import { str } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

/** Shows one clinic, or all of this person's clinics. */
export async function chooseClinic(fd: FormData) {
  const user = await getCurrentUser();
  if (!user || user.role === "patient") redirect("/login");
  const id = Number(str(fd, "clinicId"));
  const ok = clinicsOf(await db(), user).some((c) => c.id === id);
  // Only a view: which clinics someone may see is checked on every load.
  (await cookies()).set(CLINIC_COOKIE, ok ? String(id) : "", { path: "/", maxAge: ok ? 31_536_000 : 0, sameSite: "lax", httpOnly: true, secure: secureCookies() });
  const path = str(fd, "path");
  revalidatePath("/", "layout");
  // An open record may belong to the other clinic, so go back to its list.
  redirect(/^\/(patients|reviews|appointments)\/\d/.test(path) ? `/${path.split("/")[1]}` : /^\/[a-z][a-z/-]*$/.test(path) ? path : "/");
}

function details(fd: FormData): { name: string; address: string; phone: string } | string {
  const name = str(fd, "name").slice(0, 80);
  if (name.length < 3) return "Enter the clinic name.";
  return { name, address: str(fd, "address").slice(0, 160), phone: str(fd, "phone").slice(0, 30) };
}

/** Name, address and phone, printed on everything this clinic gives out. */
export async function saveClinic(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("settings");
  const d = details(fd);
  if (typeof d === "string") return { error: d };
  const err = await tx((s) => {
    const c = s.clinics.find((x) => x.id === Number(str(fd, "clinicId")));
    if (!c) return "That clinic was not found.";
    if (s.all!.clinics.some((x) => x.id !== c.id && x.name.toLowerCase() === d.name.toLowerCase())) return "Another clinic already has that name.";
    Object.assign(c, d);
    audit(s, { by: user.name, action: "Clinic details saved", detail: d.name });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/", "layout");
  await flash("Clinic details saved.");
  return { done: Date.now() };
}

export async function addClinic(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("users");
  const d = details(fd);
  if (typeof d === "string") return { error: d };
  const code = str(fd, "code").toUpperCase();
  if (!/^[A-Z]{2,5}$/.test(code)) return { error: "Short code: 2 to 5 letters, such as VEL." };
  const err = await tx((s) => {
    if (s.clinics.some((c) => c.code === code)) return "Another clinic already uses that short code.";
    if (s.clinics.some((c) => c.name.toLowerCase() === d.name.toLowerCase())) return "Another clinic already has that name.";
    s.clinics.push({ id: nextId(s, "clinics"), ...d, code, createdAt: new Date().toISOString() });
    audit(s, { by: user.name, action: "Clinic added", detail: `${d.name}, ${code}` });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/", "layout");
  await flash(`${d.name} added. Now choose who works there, under Users.`);
  return { done: Date.now() };
}

/** Only a clinic that was never used, such as one added by mistake. */
export async function removeClinic(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("users");
  const id = Number(str(fd, "clinicId"));
  const err = await tx((s, sql) => {
    const c = s.clinics.find((x) => x.id === id);
    if (!c) return "That clinic was not found.";
    if (id === 1) return "The first clinic can't be removed.";
    if ([s.patients, s.appointments, s.skinReferrals].some((list) => list.some((x) => x.clinicId === id))) return "This clinic already has patients or visits, so it stays.";
    if (s.users.some((u) => u.role !== "owner" && u.clinicIds?.includes(id))) return "People still work at this clinic. Change that under Users first.";
    s.clinics = s.clinics.filter((x) => x !== c);
    s.leaves = s.leaves.filter((l) => l.clinicId !== id);
    sql("DELETE FROM app_config WHERE key = $1", [`clinic_code:${id}`]);
    audit(s, { by: user.name, action: "Clinic removed", detail: c.name });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/", "layout");
  await flash("Clinic removed.");
  return { done: Date.now() };
}

/** Moves a patient, with the whole record and the visits still to come, to another clinic. */
export async function movePatient(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize(["users", "enrol"]);
  const patientId = Number(str(fd, "patientId"));
  // One choice holds both: "clinic:doctor".
  const [clinicId, doctorId] = str(fd, "to").split(":").map(Number);
  const err = await tx((s) => {
    const p = s.patients.find((x) => x.id === patientId && x.status !== "erased");
    const to = s.clinics.find((c) => c.id === clinicId);
    if (!p || !to) return "Choose the new clinic and doctor.";
    if (!s.users.some((u) => u.id === doctorId && u.role === "doctor" && u.active && worksAt(u, clinicId))) return `Choose a doctor who works at ${to.name}.`;
    const from = s.clinics.find((c) => c.id === p.clinicId)?.name;
    if (p.clinicId === clinicId) return `${p.name} is already at ${to.name}.`;
    p.clinicId = clinicId;
    p.doctorId = doctorId;
    for (const a of s.appointments) if (a.patientId === patientId && (a.status === "booked" || a.status === "requested")) Object.assign(a, { clinicId, doctorId });
    audit(s, { by: user.name, action: "Moved to another clinic", patientId, detail: `${from} to ${to.name}` });
    return null;
  });
  if (err) return { error: err };
  revalidatePath("/", "layout");
  await flash("Patient moved. Check the times of the visits still to come.");
  return { done: Date.now() };
}
