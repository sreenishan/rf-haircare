import "server-only";
import { cookies } from "next/headers";
import { CLINIC_COOKIE } from "./clinics";
import { str } from "./utils";
import type { Store } from "./types";

/** The clinic chosen at the top of the page; undefined shows all of this person's clinics. */
export async function pickedClinic(): Promise<number | undefined> {
  return Number((await cookies()).get(CLINIC_COOKIE)?.value) || undefined;
}

/** The clinic a new booking or patient belongs to: the one in the form, or the only one in view. */
export function clinicFrom(fd: FormData, s: Store): number | undefined {
  const asked = Number(str(fd, "clinicId"));
  if (asked) return s.clinics.some((c) => c.id === asked) ? asked : undefined;
  return s.clinics.length === 1 ? s.clinics[0].id : undefined;
}
export const CHOOSE_CLINIC = "Choose the clinic.";
