"use server";

import { authorize } from "@/lib/auth";
import { can } from "@/lib/access";
import { contains } from "@/lib/activity";
import { similarPatients, type Similar } from "@/lib/duplicates";
import { q } from "@/lib/pg";
import { db } from "@/lib/store";
import { fmtDateTime, isoDay } from "@/lib/utils";

export type Found = { key: string; group: "Patients" | "Visits"; title: string; text: string; href: string };

/** The search box at the top of every clinic page: name, mobile, patient number or diagnosis. */
export async function searchClinic(typed: string): Promise<Found[]> {
  const user = await authorize(["appointments", "records"]);
  if (typeof typed !== "string") return [];
  const text = typed.trim().slice(0, 60);
  if (text.length < 2) return [];
  const like = contains(text);
  // "+91 98765 43210" finds 9876543210. Text with letters is never a number.
  const digits = /^[\d\s+()-]+$/.test(text) ? text.replace(/\D/g, "").slice(-10) : "";
  const phone = digits.length > 2 ? `%${digits}%` : null;
  const clinics = (await db()).clinics.map((c) => c.id);
  const [patients, visits] = await Promise.all([
    q<{ id: number; name: string; uhid: string; phone: string; diagnosis: string | null }>(
      `SELECT p.id, p.name, p.uhid, p.phone, c.diagnosis
         FROM patients p
         LEFT JOIN LATERAL (SELECT diagnosis FROM case_sheets WHERE patient_id = p.id ORDER BY signed_at DESC LIMIT 1) c ON true
        WHERE p.status <> 'erased' AND p.clinic_id = ANY($4) AND (p.name ILIKE $1 OR p.uhid ILIKE $1 OR c.diagnosis ILIKE $1 OR p.phone LIKE $2)
        ORDER BY (p.name ILIKE $3) DESC, p.name LIMIT 7`,
      [like, phone, like.slice(1), clinics]
    ),
    // People with a patient record are already in the list above.
    q<{ id: number; name: string; phone: string; scheduled_at: Date; concern: string }>(
      `SELECT id, name, phone, scheduled_at, concern FROM appointments
        WHERE patient_id IS NULL AND clinic_id = ANY($3) AND (name ILIKE $1 OR concern ILIKE $1 OR phone LIKE $2)
        ORDER BY scheduled_at DESC LIMIT 4`,
      [like, phone, clinics]
    ),
  ]);
  // Without the right to open records there is nothing to click, and the diagnosis stays private.
  return [
    ...(can(user, "records") ? patients : []).map((p) => ({ key: `p${p.id}`, group: "Patients" as const, title: p.name, text: [p.uhid, p.phone, p.diagnosis].filter(Boolean).join(", "), href: `/patients/${p.id}` })),
    ...(can(user, "appointments") ? visits : []).map((v) => ({ key: `a${v.id}`, group: "Visits" as const, title: v.name, text: [fmtDateTime(v.scheduled_at), v.phone, v.concern].filter(Boolean).join(", "), href: `/appointments?date=${isoDay(v.scheduled_at)}` })),
  ];
}

/** While a new patient is typed in: who already in the records may be the same person. */
export async function findSimilar(who: { name: string; phone: string; age: number; abha: string }): Promise<Similar[]> {
  await authorize("enrol");
  if (!who || typeof who.name !== "string" || typeof who.phone !== "string" || typeof who.abha !== "string") return [];
  return similarPatients(await db(), { name: who.name.slice(0, 100), phone: who.phone.replace(/\D/g, ""), age: Number(who.age) || undefined, abha: who.abha });
}
