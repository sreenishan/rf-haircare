import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock, Mail, Smartphone, User, UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { smsProvider } from "@/lib/sms";
import { emailProvider } from "@/lib/email";
import { choosePatient, pendingChoice, requestEmailCode, requestOtp, signIn, verifyEmailCode, verifyOtp } from "@/app/actions/auth";
import { AuthButton, AuthCard, AuthError, AuthInput, AuthLabel, AuthNotice, AuthShell, Checkbox, TopLink } from "@/components/auth/auth-ui";
import { PasswordInput } from "@/components/auth/password-input";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in" };

type SP = { error?: string; tab?: string; step?: string };

export default async function LoginPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await getCurrentUser();
  if (me) redirect(me.mustChangePassword ? "/account?first=1" : landingFor(me.role));
  const { error, tab, step } = await searchParams;

  if (tab === "patient") {
    return (
      <AuthShell side="signin">
        <TopLink href="/login" icon={ArrowLeft}>Clinic team sign-in</TopLink>
        <div className="mx-auto my-auto w-full max-w-[520px] py-[28px]">
          <AuthCard title="Patient sign-in" subtitle="Your Hair & Scalp app: reminders, home photos and your progress.">
            <AuthError message={error} />
            <PatientSignIn step={step} />
          </AuthCard>

          <Link
            href="/register?mode=patient"
            className="mt-[18px] flex items-center gap-[14px] rounded-[20px] border border-white/60 bg-surface px-[20px] py-[16px] shadow-[var(--shadow-card)] hover:text-accent active:shadow-[var(--shadow-inset)]"
          >
            <span className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
              <UserPlus className="size-[20px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold text-[#0d2b27]">New patient? Create your account</span>
              <span className="block text-[14px] text-ink-2">Register to access your personal hair care dashboard</span>
            </span>
            <ArrowRight className="size-[18px] text-ink-3" aria-hidden />
          </Link>
        </div>
      </AuthShell>
    );
  }

  const email = tab === "email";
  return (
    <AuthShell side="signin">
      <div className="flex flex-wrap justify-between gap-[10px]">
        <TopLink href="/" icon={ArrowLeft}>Back to Home</TopLink>
        <TopLink href="/login?tab=patient" icon={Smartphone}>Patient app sign-in</TopLink>
      </div>
      <div className="mx-auto my-auto w-full max-w-[520px] py-[28px]">
        <AuthCard title="Welcome back" subtitle="Access your secure Hair & Scalp workspace.">
          <div role="tablist" aria-label="Sign-in method" className="mt-[22px] grid grid-cols-2 gap-[6px] rounded-[16px] bg-surface p-[6px] shadow-[var(--shadow-inset)]">
            <Tab href="/login" active={!email} icon={Lock}>Password</Tab>
            <Tab href="/login?tab=email" active={email} icon={Mail}>Email OTP</Tab>
          </div>
          <AuthError message={error} />
          {email ? <EmailSignIn step={step} /> : <PasswordSignIn />}
        </AuthCard>

        <Link
          href="/register"
          className="mt-[18px] flex items-center gap-[14px] rounded-[20px] border border-white/60 bg-surface px-[20px] py-[16px] shadow-[var(--shadow-card)] hover:text-accent active:shadow-[var(--shadow-inset)]"
        >
          <span className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
            <UserPlus className="size-[20px]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-[#0d2b27]">New here? Create your account</span>
            <span className="block text-[14px] text-ink-2">Doctors and clinic staff · Ready in a minute</span>
          </span>
          <ArrowRight className="size-[18px] text-ink-3" aria-hidden />
        </Link>
      </div>
    </AuthShell>
  );
}

function Tab({ href, active, icon: Icon, children }: { href: string; active: boolean; icon: typeof Lock; children: React.ReactNode }) {
  return (
    <Link
      role="tab"
      aria-selected={active}
      href={href}
      className={cn(
        "flex h-[46px] items-center justify-center gap-[8px] rounded-[12px] text-[15.5px] font-semibold",
        active ? "bg-surface text-accent shadow-[var(--shadow-raised-sm)]" : "text-ink-2 hover:text-ink"
      )}
    >
      <Icon className="size-[17px]" aria-hidden />
      {children}
    </Link>
  );
}

function PasswordSignIn() {
  return (
    <form action={signIn} className="mt-[22px] space-y-[18px]">
      <div>
        <AuthLabel htmlFor="username">Username or email</AuthLabel>
        <AuthInput id="username" name="username" icon={User} placeholder="Enter your username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={120} />
      </div>
      <div>
        <AuthLabel htmlFor="password">Password</AuthLabel>
        <PasswordInput id="password" name="password" placeholder="Enter your password" autoComplete="current-password" required maxLength={128} />
      </div>
      <div className="flex items-center justify-between gap-[12px]">
        <Checkbox name="remember" label="Remember me" />
        <Link href="/login/forgot" className="text-[14.5px] font-medium text-accent hover:underline">Forgot password?</Link>
      </div>
      <AuthButton type="submit">Sign in</AuthButton>
    </form>
  );
}

function EmailSignIn({ step }: { step?: string }) {
  if (!emailProvider()) {
    return (
      <AuthNotice title="Email sign-in isn't set up yet">
        The clinic hasn&rsquo;t connected an email service to this server. Sign in with your password, or ask the clinic owner.
      </AuthNotice>
    );
  }
  if (step === "code") {
    return (
      <form action={verifyEmailCode} className="mt-[22px] space-y-[18px]">
        <p className="text-[14.5px] leading-[21px] text-ink-2">
          If this email belongs to a clinic account, we&rsquo;ve sent a 6-digit code. It is valid for 10 minutes.
        </p>
        <div>
          <AuthLabel htmlFor="code">Code</AuthLabel>
          <AuthInput id="code" name="code" icon={Lock} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
        </div>
        <AuthButton type="submit">Sign in</AuthButton>
        <Link href="/login?tab=email" className="block text-center text-[14px] font-medium text-accent hover:underline">Use a different email or send a new code</Link>
      </form>
    );
  }
  return (
    <form action={requestEmailCode} className="mt-[22px] space-y-[18px]">
      <div>
        <AuthLabel htmlFor="email">Email</AuthLabel>
        <AuthInput id="email" name="email" type="email" icon={Mail} placeholder="you@clinic.com" autoComplete="email" required maxLength={120} />
      </div>
      <Checkbox name="remember" label="Remember me" />
      <AuthButton type="submit">Send code</AuthButton>
    </form>
  );
}

async function PatientSignIn({ step }: { step?: string }) {
  if (!smsProvider()) {
    return (
      <AuthNotice title="Sign in with the QR code from your clinic">
        Ask the front desk to show your app QR code, scan it with your phone camera and confirm the last four digits of your mobile number.
      </AuthNotice>
    );
  }
  if (step === "choose") {
    const list = await pendingChoice();
    if (!list?.length) redirect("/login?tab=patient");
    return (
      <form action={choosePatient} className="mt-[22px] space-y-[10px]">
        <p className="text-[14.5px] text-ink-2">This number is registered for more than one patient. Who is signing in?</p>
        {list.map((p) => (
          <button key={p.id} name="patientId" value={p.id} className="flex h-[50px] w-full items-center rounded-[10px] border border-line-2 bg-white px-[16px] text-left text-[15px] font-medium text-ink hover:border-accent-border hover:bg-accent-soft">
            {p.name}
          </button>
        ))}
      </form>
    );
  }
  if (step === "code") {
    return (
      <form action={verifyOtp} className="mt-[22px] space-y-[18px]">
        <p className="text-[14.5px] leading-[21px] text-ink-2">If this number is registered with the clinic, we&rsquo;ve sent a 6-digit code by SMS. It is valid for 5 minutes.</p>
        <div>
          <AuthLabel htmlFor="code">Code</AuthLabel>
          <AuthInput id="code" name="code" icon={Lock} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
        </div>
        <AuthButton type="submit">Sign in</AuthButton>
        <Link href="/login?tab=patient" className="block text-center text-[14px] font-medium text-accent hover:underline">Use a different number or send a new code</Link>
      </form>
    );
  }
  return (
    <form action={requestOtp} className="mt-[22px] space-y-[18px]">
      <div>
        <AuthLabel htmlFor="phone">Mobile number</AuthLabel>
        <AuthInput id="phone" name="phone" icon={Smartphone} inputMode="tel" autoComplete="tel-national" pattern="[0-9 +]{10,14}" maxLength={14} required placeholder="10-digit number" />
      </div>
      <AuthButton type="submit">Send code</AuthButton>
      <p className="text-[13.5px] leading-[19px] text-ink-3">First time? Activate the app with the QR code the clinic shows you at your visit.</p>
    </form>
  );
}
