"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize, authorizePatient } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { removePhotos, savePhoto } from "@/lib/photo-storage";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, TOPIC, recordConsent } from "@/lib/questions";
import { str } from "@/lib/utils";
import type { QuestionTopic } from "@/lib/types";
import type { FormResult } from "@/components/ui/side-panel";

const WITHDRAWN = "You have withdrawn consent for your clinical record, so nothing new can be saved. Please talk to the clinic.";

/** The patient sends a question with up to four photos to their doctor. */
export async function askDoctor(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const { user, patientId } = await authorizePatient();
  const topic = str(fd, "topic") as QuestionTopic;
  const body = str(fd, "body").slice(0, 1000);
  if (!(topic in TOPIC)) return { error: "Choose what it is about." };
  if (body.length < 5) return { error: "Write a few words about the problem." };

  const s0 = await db();
  const consent = recordConsent(s0, patientId);
  if (consent === "withdrawn") return { error: WITHDRAWN };
  if (consent === "ask" && fd.get("consent") !== "on") return { error: "Tick the box so your doctor may see and keep this." };
  const mine = s0.questions.filter((x) => x.patientId === patientId);
  if (mine.filter((x) => !x.answeredAt).length >= 3) return { error: "Three questions are still waiting. Your doctor will answer those first." };
  if (mine.filter((x) => Date.now() - new Date(x.askedAt).getTime() < 86_400_000).length >= 5) return { error: "You have sent many questions today. Please call the clinic." };

  const sent = fd.getAll("photo").filter((f): f is File => f instanceof File && f.size > 0);
  if (sent.length > MAX_PHOTOS) return { error: `Send up to ${MAX_PHOTOS} photos.` };
  const files: { name: string; data: Buffer }[] = [];
  for (const f of sent) {
    if (f.size > MAX_PHOTO_BYTES * 1.2) return { error: "One photo is too large. Take it again." };
    const data = Buffer.from(await f.arrayBuffer());
    if (data.length < 1000 || data[0] !== 0xff || data[1] !== 0xd8 || data[2] !== 0xff) return { error: "One photo could not be read. Take it again." };
    files.push({ name: `q${patientId}-${Date.now()}-${randomBytes(6).toString("hex")}.jpg`, data });
  }
  const names = files.map((f) => f.name);
  try {
    for (const f of files) await savePhoto(f.name, f.data);
    await tx((s) => {
      if (recordConsent(s, patientId) === "ask") {
        s.consents.push({ id: nextId(s, "consents"), patientId, purpose: "clinical_record", grantedAt: new Date().toISOString(), recordedBy: user.name, method: "patient_app" });
        audit(s, { by: user.name, action: "Consent given in app", patientId, detail: "Clinical record, with a question to the doctor" });
      }
      s.questions.push({ id: nextId(s, "questions"), patientId, topic, body, photos: names, askedAt: new Date().toISOString() });
      audit(s, { by: user.name, action: "Question sent to the doctor", patientId, detail: `${TOPIC[topic]}, ${names.length} photos` });
    });
  } catch (e) {
    console.error("[questions] not saved", e instanceof Error ? e.message : e);
    await removePhotos(names).catch(() => {});
    return { error: "This could not be sent just now. Try again in a minute." };
  }
  revalidatePath("/", "layout");
  await flash("Sent to your doctor. The answer shows here.");
  return { done: Date.now() };
}

/** The doctor's answer. It can ask the patient to book a video call or a visit. */
export async function answerQuestion(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize(CAN.clinicalWrite);
  const id = Number(str(fd, "id"));
  const answer = str(fd, "answer").slice(0, 2000);
  const step = str(fd, "nextStep");
  if (answer.length < 5) return { error: "Write your answer." };
  const name = await tx((s) => {
    const x = s.questions.find((q) => q.id === id && !q.answeredAt);
    const p = x && s.patients.find((y) => y.id === x.patientId && y.status !== "erased");
    if (!x || !p) return undefined;
    Object.assign(x, { answer, nextStep: step === "video" || step === "visit" ? step : undefined, answeredBy: user.name, answeredById: user.id, answeredAt: new Date().toISOString() });
    audit(s, { by: user.name, action: "Patient question answered", patientId: p.id, detail: TOPIC[x.topic] });
    return p.name;
  });
  if (!name) return { error: "This question already has an answer. Refresh the page." };
  revalidatePath("/", "layout");
  await flash(`Your answer is in ${name}'s app.`);
  return { done: Date.now() };
}

/** Runs when the patient opens the page with the answers. */
export async function markAnswersSeen() {
  const { patientId } = await authorizePatient();
  if (!(await db()).questions.some((x) => x.patientId === patientId && x.answeredAt && !x.seenAt)) return;
  await tx((s) => {
    for (const x of s.questions) if (x.patientId === patientId && x.answeredAt && !x.seenAt) x.seenAt = new Date().toISOString();
  });
}
