import type { Patient, Store } from "./types";

export type Similar = { id: number; name: string; uhid: string; age: number; why: "abha" | "phone" | "name" };

/** "Dr. Priya  S." and "priya s" are the same name. */
const plain = (name: string) => name.toLowerCase().replace(/^(dr|mr|ms|mrs)\.?\s+/, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** Patients who may be the same person: the same ABHA or mobile number, or the same name at about the same age. */
export function similarPatients(s: Pick<Store, "patients">, who: { name: string; phone: string; age?: number; abha?: string }): Similar[] {
  const name = plain(who.name);
  const why = (p: Patient): Similar["why"] | undefined =>
    who.abha && p.abhaNumber === who.abha ? "abha"
    : who.phone && p.phone === who.phone ? "phone"
    : name.length > 2 && who.age && Math.abs(p.age - who.age) <= 2 && plain(p.name) === name ? "name"
    : undefined;
  const order = { abha: 0, phone: 1, name: 2 };
  return s.patients
    .filter((p) => p.status !== "erased")
    .flatMap((p) => { const w = why(p); return w ? [{ id: p.id, name: p.name, uhid: p.uhid, age: p.age, why: w }] : []; })
    .sort((a, b) => order[a.why] - order[b.why])
    .slice(0, 5);
}
