import type { Patient, PatientQuestion, QuestionTopic, Store, User } from "./types";
import { hasConsent } from "./hair";

/** Questions with photos that patients send between visits. */

export const TOPIC: Record<QuestionTopic, string> = {
  hair_fall: "More hair fall",
  scalp: "Itching, redness or pimples",
  medicine: "My medicine",
  progress: "Is my hair improving?",
  other: "Something else",
};
export const MAX_PHOTOS = 4;
/** The browser makes each photo smaller than this before it is sent. */
export const MAX_PHOTO_BYTES = 900_000;

/** Questions still waiting for this doctor, the longest wait first. */
export const openQuestions = (s: Store, user: Pick<User, "id" | "role">) =>
  s.questions
    .filter((x) => !x.answeredAt)
    .map((x) => ({ x, p: s.patients.find((p) => p.id === x.patientId) }))
    .filter((r): r is { x: PatientQuestion; p: Patient } => Boolean(r.p) && r.p!.status !== "erased" && (user.role !== "doctor" || r.p!.doctorId === user.id));

/** An answer the patient has not opened yet. */
export const newAnswer = (s: Store, patientId: number) => s.questions.find((x) => x.patientId === patientId && x.answeredAt && !x.seenAt);

/**
 * Whether the app may keep what this patient sends.
 *   yes        the clinical-record consent is there
 *   ask        never given: the patient can give it in the app
 *   withdrawn  taken back: only the clinic can start again
 */
export function recordConsent(s: Store, patientId: number): "yes" | "ask" | "withdrawn" {
  if (hasConsent(s, patientId, "clinical_record")) return "yes";
  return s.consents.some((c) => c.patientId === patientId && c.purpose === "clinical_record") ? "withdrawn" : "ask";
}
