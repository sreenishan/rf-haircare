"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { removePhotos, savePhoto } from "@/lib/photo-storage";
import { audit, tx } from "@/lib/store";
import { str } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

const PREFIX = "data:image/jpeg;base64,";

/** A doctor's own details, printed under every prescription they write. */
export async function saveDoctorProfile(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const me = await authorize("doctor");
  const years = str(fd, "experienceYears");
  if (years && !/^\d{1,2}$/.test(years)) return { error: "Years of experience: a number up to 99, or leave it empty." };
  const picture = String(fd.get("signature") ?? "");
  const remove = str(fd, "signatureRemoved") === "1";
  let file: string | undefined;
  if (picture) {
    const data = picture.startsWith(PREFIX) ? Buffer.from(picture.slice(PREFIX.length), "base64") : Buffer.alloc(0);
    if (data.length < 500 || data.length > 400_000 || data[0] !== 0xff || data[1] !== 0xd8) return { error: "The signature was not received. Draw it again." };
    file = `sig${me.id}-${Date.now()}-${randomBytes(4).toString("hex")}.jpg`;
    try {
      await savePhoto(file, data);
    } catch (e) {
      console.error("[profile] signature not saved", e instanceof Error ? e.message : e);
      return { error: "The signature could not be saved just now. Try again in a minute." };
    }
  }
  const old = await tx((s) => {
    const u = s.users.find((x) => x.id === me.id)!;
    const was = u.signatureFile;
    u.qualifications = str(fd, "qualifications").slice(0, 120) || undefined;
    u.registrationNo = str(fd, "registrationNo").slice(0, 40) || undefined;
    u.speciality = str(fd, "speciality").slice(0, 80) || undefined;
    u.experienceYears = years ? Number(years) : undefined;
    if (file || remove) u.signatureFile = file;
    audit(s, { by: me.name, action: "Doctor profile saved", detail: file ? "With a new signature" : remove && was ? "Signature removed" : "" });
    return file || remove ? was : undefined;
  });
  // The old picture goes only after the new one is on record.
  if (old) await removePhotos([old]).catch((e) => console.error("[profile] old signature not removed", e instanceof Error ? e.message : e));
  revalidatePath("/account");
  await flash("Profile saved. It prints on your prescriptions.");
  return { done: Date.now() };
}
