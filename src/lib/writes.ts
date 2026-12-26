import "server-only";
import { nextId } from "./store";
import { nextDayIn } from "./leave";
import { INTAKE_OPTIONS, isNone } from "./constants";
import { addDays, isoDay, str } from "./utils";
import type { IntakeAnswers, Store } from "./types";

/** Write helpers shared by server actions. Not server actions themselves. */

/** Books every review at the doctor's set points from the enrolment date, or the next day the doctor is in. */
export function bookStandardReviews(s: Store, patientId: number, from: Date) {
  for (const w of s.templates.reviewWeeks) {
    s.reviews.push({
      id: nextId(s, "reviews"),
      patientId,
      label: `${w}-week review`,
      dueDate: nextDayIn(s, patientId, isoDay(addDays(from, w * 7)), "11:00"),
      mode: "in_clinic",
      status: "scheduled",
      slot: "11:00",
      bookedBy: "clinic",
    });
  }
}

function list(fd: FormData, key: string, allowed: string[]) {
  const picked = fd.getAll(key).map(String).filter((v) => allowed.includes(v));
  return picked.some((v) => !isNone(v)) ? picked.filter((v) => !isNone(v)) : picked;
}

/** Shared by the clinic intake form and the patient app questionnaire. */
export function readIntake(fd: FormData): IntakeAnswers {
  const o = INTAKE_OPTIONS;
  return {
    chiefConcern: str(fd, "chiefConcern").slice(0, 300),
    onset: o.onset.includes(str(fd, "onset")) ? str(fd, "onset") : "",
    duration: o.duration.includes(str(fd, "duration")) ? str(fd, "duration") : "",
    pattern: o.pattern.includes(str(fd, "pattern")) ? str(fd, "pattern") : "",
    familyHistory: list(fd, "familyHistory", o.familyHistory),
    recentIllness: list(fd, "recentIllness", o.recentIllness),
    childbirthLast12m: (["yes", "no", "na"].includes(str(fd, "childbirth")) ? str(fd, "childbirth") : "na") as IntakeAnswers["childbirthLast12m"],
    crashDiet: (["yes", "no"].includes(str(fd, "crashDiet")) ? str(fd, "crashDiet") : "") as IntakeAnswers["crashDiet"],
    thyroidPcos: list(fd, "thyroidPcos", o.thyroidPcos),
    medicines: str(fd, "medicines").slice(0, 500),
    scalpSymptoms: list(fd, "scalpSymptoms", o.scalpSymptoms),
    hairCare: list(fd, "hairCare", o.hairCare),
    notes: str(fd, "notes").slice(0, 1000),
  };
}

/** Redirect back with an on-page error message. */
export function failPath(path: string, message: string) {
  return `${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(message)}`;
}

import { randomBytes } from "node:crypto";
import { savePhoto } from "./photo-storage";
import type { PhotoAlignment, PhotoQuality } from "./types";

/**
 * Validates and stores a photo sent from guided capture. Accepts only a JPEG
 * data URL under 3 MB that passed the quality check in the browser.
 */
export async function storeUploadedPhoto(fd: FormData, patientId: number): Promise<
  | { ok: true; file: string; quality: PhotoQuality; alignment?: PhotoAlignment }
  | { ok: false; error: string }
> {
  const image = String(fd.get("image") ?? "");
  const prefix = "data:image/jpeg;base64,";
  if (!image.startsWith(prefix)) return { ok: false, error: "The photo was not received. Take it again." };
  const buf = Buffer.from(image.slice(prefix.length), "base64");
  if (buf.length < 1000 || buf.length > 3 * 1024 * 1024) return { ok: false, error: "The photo is empty or too large." };
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return { ok: false, error: "The photo is not a valid JPEG." };

  let quality: PhotoQuality;
  let alignment: PhotoAlignment | undefined;
  try {
    const q = JSON.parse(String(fd.get("quality") ?? "{}"));
    quality = {
      brightness: Number(q.brightness) || 0,
      sharpness: Number(q.sharpness) || 0,
      width: Number(q.width) || 0,
      height: Number(q.height) || 0,
      passed: q.passed === true,
      issues: Array.isArray(q.issues) ? q.issues.map(String).slice(0, 6) : [],
    };
    const a = fd.get("alignment");
    if (a) {
      const j = JSON.parse(String(a));
      const clamp = (v: unknown, lo: number, hi: number, d: number) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
      };
      alignment = {
        dx: clamp(j.dx, -20, 20, 0),
        dy: clamp(j.dy, -20, 20, 0),
        scale: clamp(j.scale, 0.7, 1.4, 1),
        rotation: clamp(j.rotation, -15, 15, 0),
        score: clamp(j.score, 0, 1, 0),
      };
    }
  } catch {
    return { ok: false, error: "The quality check result was not received. Take the photo again." };
  }
  if (!quality.passed) return { ok: false, error: "This photo did not pass the quality check. Retake it." };

  const file = `p${patientId}-${Date.now()}-${randomBytes(4).toString("hex")}.jpg`;
  try {
    await savePhoto(file, buf);
  } catch (e) {
    console.error("[photos] save failed", e instanceof Error ? e.message : e);
    return { ok: false, error: "The photo could not be saved just now. Try again in a minute." };
  }
  return { ok: true, file, quality, alignment };
}
