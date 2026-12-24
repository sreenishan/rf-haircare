import type { Patient } from "./types";

/** The QR code that opens the patient app: one use, a short life, few tries. */
export const APP_CODE_MINUTES = 15;
export const APP_CODE_TRIES = 5;

export function appCodeWorks(p: Pick<Patient, "appCode" | "appCodeAt" | "appCodeTries" | "status">): boolean {
  return Boolean(
    p.appCode && p.appCodeAt && p.status === "active" && p.appCodeTries < APP_CODE_TRIES && Date.now() - new Date(p.appCodeAt).getTime() < APP_CODE_MINUTES * 60_000
  );
}
