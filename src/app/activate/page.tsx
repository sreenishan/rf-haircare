import Image from "next/image";
import { db } from "@/lib/store";
import { activateApp } from "@/app/actions/app";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { ErrorBanner } from "@/components/form-bits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activate the app" };

/** Opened from the QR code shown at the first visit. */
export default async function ActivatePage({ searchParams }: { searchParams: Promise<{ code?: string; error?: string }> }) {
  const { code = "", error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.appCode && x.appCode === code.toUpperCase() && x.status === "active");
  return (
    <main className="flex min-h-screen items-start justify-center bg-surface-2 px-[16px] py-[40px]">
      <div className="w-full max-w-[420px] rounded-[16px] border border-line bg-white p-[24px]">
        <div className="mb-[18px] flex items-center gap-[10px]">
          <Image src="/brand/rf-logo.png" alt="" width={32} height={32} className="rounded-[6px]" />
          <div className="leading-tight">
            <div className="text-[14px] font-semibold">{s.settings.clinicName}</div>
            <div className="text-[12px] text-accent">Hair &amp; Scalp care</div>
          </div>
        </div>
        <ErrorBanner message={error} />
        {!p ? (
          <p className="text-[14px] text-ink-2">This activation link has expired or was already used. Ask the clinic to show a new QR code.</p>
        ) : (
          <form action={activateApp} className="space-y-[14px]">
            <input type="hidden" name="code" value={code} />
            <div>
              <h1 className="text-[20px] font-semibold">Welcome, {p.name.split(" ")[0]}</h1>
              <p className="mt-[4px] text-[13.5px] text-ink-3">Confirm it&rsquo;s you to see your plan, reminders and reviews.</p>
            </div>
            <div>
              <Label htmlFor="last4" required>Last 4 digits of your mobile number</Label>
              <Input id="last4" name="last4" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete="off" />
            </div>
            <div className="rounded-[10px] border border-line bg-surface-3 p-[12px] text-[12.5px] leading-[18px] text-ink-2">
              <p className="font-medium text-ink">Privacy notice</p>
              <p className="mt-[4px]">
                {s.settings.clinicName} uses this app to remind you about your treatment, collect your monthly hair photos and share progress your doctor has reviewed. Your photos stay in your medical record and are never used in advertising. You can withdraw consent or ask for erasure at any time from Privacy in the app.
              </p>
            </div>
            <label className="flex items-start gap-[8px] text-[13px]">
              <input type="checkbox" name="notice" required className="mt-[3px] accent-[#0f766e]" /> I have read the privacy notice
            </label>
            <Button type="submit" size="lg" className="w-full">Activate</Button>
          </form>
        )}
      </div>
    </main>
  );
}
