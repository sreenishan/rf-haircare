import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { emailProvider } from "@/lib/email";
import { completePasswordReset, requestPasswordReset } from "@/app/actions/auth";
import { AuthButton, AuthCard, AuthError, AuthInput, AuthLabel, AuthNotice, AuthShell, TopLink } from "@/components/auth/auth-ui";
import { PasswordInput } from "@/components/auth/password-input";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ error?: string; step?: string }> }) {
  const me = await getCurrentUser();
  if (me) redirect(landingFor(me.role));
  const { error, step } = await searchParams;
  const on = emailProvider() !== null;

  return (
    <AuthShell side="signin">
      <TopLink href="/login" icon={ArrowLeft}>Back to sign in</TopLink>
      <div className="mx-auto my-auto w-full max-w-[520px] py-[28px]">
        <AuthCard title="Reset your password" subtitle={on ? "We'll email a code to the address on your clinic account." : undefined}>
          <AuthError message={error} />
          {!on ? (
            <AuthNotice title="Ask the clinic owner">
              Password reset by email isn&rsquo;t set up on this server. The clinic owner can set a temporary password for you under Users.
            </AuthNotice>
          ) : step === "code" ? (
            <form action={completePasswordReset} className="mt-[22px] space-y-[18px]">
              <p className="text-[14.5px] leading-[21px] text-ink-2">If this email belongs to a clinic account, we&rsquo;ve sent a 6-digit code. It is valid for 10 minutes.</p>
              <div>
                <AuthLabel htmlFor="code" required>Code</AuthLabel>
                <AuthInput id="code" name="code" icon={Lock} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
              </div>
              <div>
                <AuthLabel htmlFor="password" required>New password</AuthLabel>
                <PasswordInput id="password" name="password" placeholder="At least 10 characters" autoComplete="new-password" required minLength={10} maxLength={128} />
                <p className="mt-[6px] text-[13px] text-ink-3">At least 10 characters, with letters and numbers.</p>
              </div>
              <div>
                <AuthLabel htmlFor="confirm" required>Confirm new password</AuthLabel>
                <PasswordInput id="confirm" name="confirm" placeholder="Type it again" autoComplete="new-password" required maxLength={128} />
              </div>
              <AuthButton type="submit">Set new password</AuthButton>
              <Link href="/login/forgot" className="block text-center text-[14px] font-medium text-accent hover:underline">Send a new code</Link>
            </form>
          ) : (
            <form action={requestPasswordReset} className="mt-[22px] space-y-[18px]">
              <div>
                <AuthLabel htmlFor="email" required>Email</AuthLabel>
                <AuthInput id="email" name="email" type="email" icon={Mail} placeholder="you@clinic.com" autoComplete="email" required maxLength={120} />
              </div>
              <AuthButton type="submit">Send code</AuthButton>
              <p className="text-[13.5px] leading-[19px] text-ink-3">No email on your account? Ask the clinic owner to reset your password.</p>
            </form>
          )}
        </AuthCard>
      </div>
    </AuthShell>
  );
}
