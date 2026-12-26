"use server";

import { revalidatePath } from "next/cache";
import { audit, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { flash } from "@/lib/flash";
import { str } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

export async function saveSettings(_prev: FormResult, fd: FormData): Promise<FormResult> {
  const user = await authorize("settings");
  const interval = Number(str(fd, "homePhotoIntervalDays"));
  if (!Number.isInteger(interval) || interval < 7 || interval > 90) return { error: "Choose 7 to 90 days between home photos." };
  await tx((s) => {
    const was = s.settings.exportsEnabled;
    s.settings = {
      ...s.settings,
      exportsEnabled: fd.get("exportsEnabled") === "on",
      homePhotoIntervalDays: interval,
    };
    audit(s, { by: user.name, action: "Clinic settings saved", detail: was !== s.settings.exportsEnabled ? `Exports ${s.settings.exportsEnabled ? "enabled" : "disabled"}` : "Details updated" });
  });
  revalidatePath("/", "layout");
  await flash("Settings saved.");
  return { done: Date.now() };
}

