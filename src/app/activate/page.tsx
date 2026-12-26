import Link from "next/link";
import { appCodeWorks } from "@/lib/app-code";
import { clinicOfPatient } from "@/lib/clinics";
import { db } from "@/lib/store";
import { activateApp } from "@/app/actions/app";
import { AuthButton, AuthCard, AuthError, AuthFoot, AuthInput, AuthLabel, AuthNotice, AuthShell, Checkbox } from "@/components/auth/auth-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activate the app" };

/** Opened from the QR code shown at the first visit. */
export default async function ActivatePage({ searchParams }: { searchParams: Promise<{ code?: string; error?: string }> }) {
  const { code = "", error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.appCode && x.appCode === code.toUpperCase() && appCodeWorks(x));
  const clinic = p ? clinicOfPatient(s, p).name : "";
  if (!p) {
    return (
      <AuthShell>
        <AuthCard title="Ask for a new code" subtitle="This activation link has expired or was already used. Ask the clinic to show a new QR code.">
          <AuthError message={error} />
          <AuthFoot>
            <p>Already have an account? <Link href="/login?tab=patient">Sign in</Link></p>
          </AuthFoot>
        </AuthCard>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <AuthCard
        title={`${p.appActivatedAt ? "Welcome back" : "Welcome"}, ${p.name.split(" ")[0]}`}
        subtitle={`${clinic}. Confirm it\u2019s you to see your plan, reminders and reviews.`}
      >
        <AuthError message={error} />
        <form action={activateApp} className="mt-[24px] space-y-[18px]">
          <input type="hidden" name="code" value={code} />
          <div>
            <AuthLabel htmlFor="last4">Last 4 digits of your mobile number</AuthLabel>
            <AuthInput id="last4" name="last4" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete="off" className="tracking-[0.3em]" />
          </div>
          <AuthNotice title="Privacy notice">
            {clinic} uses this app to remind you about your treatment, collect your monthly hair photos and share progress your doctor has reviewed. Your photos stay in your medical record and are never used in advertising. You can withdraw consent or ask for erasure at any time from Privacy in the app.
          </AuthNotice>
          <Checkbox name="notice" required label="I have read the privacy notice" />
          <AuthButton type="submit">{p.appActivatedAt ? "Open my app" : "Activate"}</AuthButton>
        </form>
      </AuthCard>
    </AuthShell>
  );
}
