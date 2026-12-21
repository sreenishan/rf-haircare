"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, nextId, tx, db } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { SCALE_VALUES } from "@/lib/constants";
import { failPath } from "@/lib/writes";
import { hasConsent } from "@/lib/hair";
import { isoDay, str } from "@/lib/utils";
import type { GradingScale, PhotoView, RegimenItem } from "@/lib/types";

function fail(path: string, message: string): never {
  redirect(failPath(path, message));
}

async function patientOr404(id: number) {
  const p = (await db()).patients.find((x) => x.id === id);
  if (!p || p.status === "erased") redirect("/patients");
  return p;
}

export async function saveCaseSheet(fd: FormData) {
  const user = await authorize(CAN.clinicalWrite);
  const patientId = Number(str(fd, "patientId"));
  await patientOr404(patientId);
  const back = `/patients/${patientId}/case-sheet?new=1`;
  const t = (await db()).templates;
  const pullTest = str(fd, "pullTest");
  const diagnosis = str(fd, "diagnosis");
  const hairs = Number(str(fd, "pullTestHairs"));
  if (!["negative", "positive"].includes(pullTest)) fail(back, "Record the pull test result.");
  if (!t.diagnoses.includes(diagnosis)) fail(back, "Choose a diagnosis from your pick-list.");
  if (str(fd, "pullTestHairs") && (!Number.isInteger(hairs) || hairs < 0 || hairs > 60)) fail(back, "Hairs pulled must be a number from 0 to 60.");

  await tx((s) => {
    s.caseSheets.push({
      id: nextId(s, "caseSheets"),
      patientId,
      doctorId: user.id,
      visitDate: isoDay(),
      pullTest: pullTest as "negative" | "positive",
      pullTestHairs: str(fd, "pullTestHairs") ? hairs : undefined,
      scalpFindings: fd.getAll("scalpFindings").map(String).filter((f) => t.scalpFindings.includes(f)),
      trichoscopy: str(fd, "trichoscopy").slice(0, 1000),
      diagnosis,
      notes: str(fd, "notes").slice(0, 2000),
      signedAt: new Date().toISOString(),
    });
    audit(s, { by: user.name, action: "Case sheet signed", patientId, detail: diagnosis });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Case sheet signed and added to the record.");
  redirect(`/patients/${patientId}/case-sheet`);
}

export async function saveGrading(fd: FormData) {
  const user = await authorize(CAN.clinicalWrite);
  const patientId = Number(str(fd, "patientId"));
  await patientOr404(patientId);
  const back = `/patients/${patientId}/case-sheet`;
  const scale = str(fd, "scale") as GradingScale;
  const value = str(fd, "value");
  let saltRegions: { vertex: number; posterior: number; right: number; left: number } | undefined;
  if (scale === "salt") {
    const r = (k: string) => Math.max(0, Math.min(100, Number(str(fd, `salt_${k}`)) || 0));
    saltRegions = { vertex: r("vertex"), posterior: r("posterior"), right: r("right"), left: r("left") };
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 100) fail(back, "SALT score must be between 0 and 100.");
  } else if (!(scale in SCALE_VALUES) || !SCALE_VALUES[scale as keyof typeof SCALE_VALUES].includes(value)) {
    fail(back, "Choose a grade on the selected scale.");
  }
  await tx((s) => {
    s.gradings.push({ id: nextId(s, "gradings"), patientId, doctorId: user.id, date: isoDay(), scale, value, saltRegions });
    audit(s, { by: user.name, action: "Graded", patientId, detail: `${scale} ${value}` });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Grade recorded.");
  redirect(back);
}

export async function savePlan(fd: FormData) {
  const user = await authorize(CAN.clinicalWrite);
  const patientId = Number(str(fd, "patientId"));
  await patientOr404(patientId);
  const back = `/patients/${patientId}/plan?edit=1`;
  let items: RegimenItem[] = [];
  try {
    const raw = JSON.parse(str(fd, "items") || "[]") as RegimenItem[];
    items = raw
      .map((i) => ({
        name: String(i.name ?? "").trim().slice(0, 120),
        kind: (["topical", "tablet", "shampoo", "supplement", "other"].includes(i.kind) ? i.kind : "other") as RegimenItem["kind"],
        dose: String(i.dose ?? "").trim().slice(0, 120),
        times: (Array.isArray(i.times) ? i.times : []).map(String).filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)).slice(0, 4),
        weekdays: Array.isArray(i.weekdays) && i.weekdays.length && i.weekdays.length < 7 ? i.weekdays.map(Number).filter((d) => d >= 0 && d <= 6) : undefined,
        instructions: String(i.instructions ?? "").trim().slice(0, 300),
        durationDays: Math.max(1, Math.min(730, Math.round(Number(i.durationDays) || 90))),
      }))
      .filter((i) => i.name);
  } catch {
    fail(back, "The regimen could not be read. Try again.");
  }
  if (items.length === 0) fail(back, "Add at least one item to the regimen.");
  if (items.some((i) => i.times.length === 0)) fail(back, "Every item needs at least one reminder time.");
  const labs = fd.getAll("labs").map(String).slice(0, 30);
  const regimenName = str(fd, "regimenName") || "Custom regimen";

  await tx((s) => {
    s.plans.filter((p) => p.patientId === patientId).forEach((p) => (p.active = false));
    s.plans.push({
      id: nextId(s, "plans"),
      patientId,
      doctorId: user.id,
      createdAt: new Date().toISOString(),
      regimenName,
      items,
      labs,
      advice: str(fd, "advice").slice(0, 1000),
      active: true,
    });
    audit(s, { by: user.name, action: "Plan prescribed", patientId, detail: `${regimenName}: ${items.map((i) => i.name).join(", ")}` });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Plan saved. The patient app reminders now follow it.");
  redirect(`/patients/${patientId}/plan`);
}

const VIEWS: PhotoView[] = ["hairline", "crown", "vertex", "left_temple", "right_temple", "part_line", "donor", "trichoscopy"];

/** Releases a before/after pair to the patient app, with the doctor's note. */
export async function releaseProgress(fd: FormData) {
  const user = await authorize(CAN.clinicalWrite);
  const patientId = Number(str(fd, "patientId"));
  await patientOr404(patientId);
  const view = str(fd, "view") as PhotoView;
  const before = Number(str(fd, "before"));
  const after = Number(str(fd, "after"));
  const note = str(fd, "note");
  const back = `/patients/${patientId}/photos/compare?view=${view}&a=${before}&b=${after}`;
  const s0 = await db();
  const pb = s0.photos.find((p) => p.id === before && p.patientId === patientId && p.view === view);
  const pa = s0.photos.find((p) => p.id === after && p.patientId === patientId && p.view === view);
  if (!VIEWS.includes(view) || !pb || !pa) fail(back, "Choose two photos of the same view.");
  if (pb.id === pa.id) fail(back, "Choose two different photos.");
  if (note.length < 10) fail(back, "Add a short note explaining the result to the patient.");
  if (!hasConsent(s0, patientId, "clinical_record")) fail(back, "Clinical-record consent is withdrawn; photos cannot be shared.");
  const [b, a] = pb.takenAt <= pa.takenAt ? [pb, pa] : [pa, pb];
  await tx((s) => {
    s.releases.push({ id: nextId(s, "releases"), patientId, view, beforePhotoId: b.id, afterPhotoId: a.id, note: note.slice(0, 600), releasedAt: new Date().toISOString(), releasedBy: user.id });
    audit(s, { by: user.name, action: "Progress released to patient app", patientId, detail: view });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Released. The patient now sees this comparison in the app.");
  redirect(`/patients/${patientId}/photos`);
}

export async function withdrawRelease(fd: FormData) {
  const user = await authorize(CAN.clinicalWrite);
  const patientId = Number(str(fd, "patientId"));
  const id = Number(str(fd, "id"));
  await tx((s) => {
    const before = s.releases.length;
    s.releases = s.releases.filter((r) => !(r.id === id && r.patientId === patientId));
    if (s.releases.length !== before) audit(s, { by: user.name, action: "Progress release withdrawn", patientId, detail: `Release ${id}` });
  });
  revalidatePath(`/patients/${patientId}`);
  await flash("Release withdrawn from the patient app.");
  redirect(`/patients/${patientId}/photos`);
}
