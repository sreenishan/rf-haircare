import Image from "next/image";
import { requirePatient } from "@/lib/auth";
import { readFlash } from "@/lib/flash";
import { db } from "@/lib/store";
import { AppTabBar } from "@/components/app-tabbar";
import { Toaster } from "@/components/toaster";

export const metadata = { title: { default: "My hair care", template: "%s · RF Health" } };

/** The patient app: a phone-width column with a bottom tab bar. */
export default async function PatientAppLayout({ children }: { children: React.ReactNode }) {
  const { patient } = await requirePatient();
  const clinic = (await db()).settings.clinicName;
  return (
    <div className="min-h-screen bg-surface-2">
      <header className="sticky top-0 z-20 bg-surface/85 shadow-[0_8px_16px_-10px_rgb(163_177_198/0.7)] backdrop-blur">
        <div className="mx-auto flex h-[56px] max-w-[520px] items-center gap-[10px] px-[16px] md:max-w-[640px]">
          <Image src="/brand/rf-logo.png" alt="" width={28} height={28} className="rounded-[6px]" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[14px] font-semibold text-ink">{clinic}</div>
            <div className="text-[11.5px] text-accent">Hair &amp; Scalp care</div>
          </div>
          <span className="truncate text-[12.5px] text-ink-3">{patient.name.split(" ")[0]}</span>
        </div>
      </header>
      <main className="mx-auto max-w-[520px] px-[16px] pb-[calc(96px+env(safe-area-inset-bottom))] pt-[16px] md:max-w-[640px] md:pt-[24px]">{children}</main>
      <AppTabBar />
      <Toaster flash={await readFlash()} />
    </div>
  );
}
