"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, db, nextId, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { flash } from "@/lib/flash";
import { ALL_VIEWS, VIEW_LABEL, requiredViews } from "@/lib/constants";
import { baselineStatus, hasConsent } from "@/lib/hair";
import { failPath, storeUploadedPhoto } from "@/lib/writes";
import { str } from "@/lib/utils";
import type { PhotoView } from "@/lib/types";

/** Saves a clinic photo from guided capture, then moves to the next missing view. */
export async function saveClinicPhoto(fd: FormData) {
  const user = await authorize(CAN.photos);
  const patientId = Number(str(fd, "patientId"));
  const view = str(fd, "view") as PhotoView;
  const back = `/patients/${patientId}/photos/capture?view=${view}`;
  const s0 = await db();
  const p = s0.patients.find((x) => x.id === patientId);
  if (!p || p.status === "erased") redirect("/patients");
  if (!ALL_VIEWS.includes(view)) redirect(failPath(back, "Unknown photo view."));
  if (!hasConsent(s0, patientId, "clinical_record")) redirect(failPath(back, "Clinical-record consent is not on file, so photos cannot be stored."));

  const stored = await storeUploadedPhoto(fd, patientId);
  if (!stored.ok) redirect(failPath(back, stored.error));

  await tx((s) => {
    s.photos.push({
      id: nextId(s, "photos"),
      patientId,
      view,
      source: "clinic",
      takenAt: new Date().toISOString(),
      takenBy: user.name,
      file: stored.file,
      quality: stored.quality,
      alignment: stored.alignment,
    });
    audit(s, { by: user.name, action: "Clinic photo taken", patientId, detail: VIEW_LABEL[view] });
  });
  revalidatePath(`/patients/${patientId}`);

  const s = await db();
  const base = baselineStatus(s, s.patients.find((x) => x.id === patientId)!);
  const order = requiredViews(p.pattern);
  const next = order.slice(order.indexOf(view) + 1).find((v) => base.missing.includes(v)) ?? base.missing[0];
  if (next) {
    await flash(`${VIEW_LABEL[view]} saved. Next: ${VIEW_LABEL[next]}.`);
    redirect(`/patients/${patientId}/photos/capture?view=${next}`);
  }
  await flash(`${VIEW_LABEL[view]} saved.`);
  redirect(`/patients/${patientId}/photos`);
}
