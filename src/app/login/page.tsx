import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, FlaskConical, Lock } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { smsProvider, getLastDevSmsCode } from "@/lib/sms";
import { emailProvider, getLastDevEmailCode } from "@/lib/email";
import { choosePatient, pendingChoice, requestEmailCode, requestOtp, signIn, verifyEmailCode, verifyOtp } from "@/app/actions/auth";
import { AuthButton, AuthCard, AuthError, AuthFoot, AuthInput, AuthLabel, AuthNotice, AuthShell, Checkbox, TopLink } from "@/components/auth/auth-ui";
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
      <AuthShell>
        <TopLink href="/login" icon={ArrowLeft}>Clinic team</TopLink>
        <AuthCard title="Patient sign-in" subtitle="Your reminders, home photos and hair progress.">
          <AuthError message={error} />
          <PatientSignIn step={step} />
          <AuthFoot>
            <p>New patient? <Link href="/register?mode=patient">Create your account</Link></p>
          </AuthFoot>
        </AuthCard>
      </AuthShell>
    );
  }

  const email = tab === "email";
  return (
    <AuthShell>
      <TopLink href="/" icon={ArrowLeft}>Home</TopLink>
      <AuthCard title="Welcome back" subtitle="Sign in to your clinic workspace.">
        <div role="tablist" aria-label="Sign-in method" className="mt-[24px] grid grid-cols-2 rounded-[14px] border border-white/20 bg-white/[0.075] p-[5px]">
          <Tab href="/login" active={!email}>Password</Tab>
          <Tab href="/login?tab=email" active={email}>Email code</Tab>
        </div>
        <AuthError message={error} />
        {email ? <EmailSignIn step={step} /> : <PasswordSignIn />}
        <AuthFoot>
          <p>New here? <Link href="/register">Create your account</Link></p>
          <p>Are you a patient? <Link href="/login?tab=patient">Open the patient app</Link></p>
        </AuthFoot>
      </AuthCard>
    </AuthShell>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      role="tab"
      aria-selected={active}
      href={href}
      className={cn(
        "flex h-[44px] items-center justify-center rounded-[10px] text-[15px] font-semibold",
        active ? "bg-accent text-[#0b281c]" : "text-ink-2 hover:text-ink"
      )}
    >
      {children}
    </Link>
  );
}

function PasswordSignIn() {
  return (
    <form action={signIn} className="mt-[22px] space-y-[18px]">
      <div>
        <AuthLabel htmlFor="username">Username or email</AuthLabel>
        <AuthInput id="username" name="username" placeholder="Enter your username" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={120} />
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
    const devCode = emailProvider() === "console" ? getLastDevEmailCode() : null;
    return (
      <form action={verifyEmailCode} className="mt-[22px] space-y-[18px]">
        <p className="text-[14.5px] leading-[21px] text-ink-2">
          If this email belongs to a clinic account, we&rsquo;ve sent a 6-digit code. It is valid for 10 minutes.
        </p>
        {devCode && (
          <div className="flex items-start gap-[10px] rounded-[12px] border border-amber-200 bg-amber-50 px-[14px] py-[11px] text-[13.5px] text-amber-800">
            <FlaskConical className="mt-[1px] size-[16px] shrink-0" aria-hidden />
            <span><span className="font-semibold">Dev mode — your code:</span> <span className="font-mono tracking-[0.2em]">{devCode}</span></span>
          </div>
        )}
        <div>
          <AuthLabel htmlFor="code">Code</AuthLabel>
          <AuthInput id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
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
        <AuthInput id="email" name="email" type="email" placeholder="you@clinic.com" autoComplete="email" required maxLength={120} />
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
    const devOtp = smsProvider() === "console" ? getLastDevSmsCode() : null;
    return (
      <form action={verifyOtp} className="mt-[22px] space-y-[18px]">
        <p className="text-[14.5px] leading-[21px] text-ink-2">If this number is registered with the clinic, we&rsquo;ve sent a 6-digit code by SMS. It is valid for 5 minutes.</p>
        {devOtp && (
          <div className="flex items-start gap-[10px] rounded-[12px] border border-amber-200 bg-amber-50 px-[14px] py-[11px] text-[13.5px] text-amber-800">
            <FlaskConical className="mt-[1px] size-[16px] shrink-0" aria-hidden />
            <span><span className="font-semibold">Dev mode — your code:</span> <span className="font-mono tracking-[0.2em]">{devOtp}</span></span>
          </div>
        )}
        <div>
          <AuthLabel htmlFor="code">Code</AuthLabel>
          <AuthInput id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
        </div>
        <AuthButton type="submit">Sign in</AuthButton>
        <Link href="/login?tab=patient" className="block text-center text-[14px] font-medium text-accent hover:underline">Use a different number or send a new code</Link>
      </form>
    );
  }
  return (
    <>
      <form action={requestOtp} className="mt-[22px] space-y-[18px]">
        <div>
          <AuthLabel htmlFor="phone">Mobile number</AuthLabel>
          <AuthInput id="phone" name="phone" inputMode="tel" autoComplete="tel-national" pattern="[0-9 +]{10,14}" maxLength={14} required placeholder="10-digit number" />
        </div>
        <AuthButton type="submit">Send code</AuthButton>
        <p className="text-[13.5px] leading-[19px] text-ink-3">First time? Activate the app with the QR code the clinic shows you at your visit.</p>
      </form>
      <div className="mt-[18px] flex items-center gap-[10px]">
        <div className="h-px flex-1 bg-line-2" />
        <span className="text-[12px] text-ink-3">or</span>
        <div className="h-px flex-1 bg-line-2" />
      </div>
      <Link
        href="/login"
        className="mt-[14px] flex h-[48px] w-full items-center justify-center gap-[8px] rounded-[12px] border border-white/25 text-[15px] font-semibold hover:border-accent hover:text-accent"
      >
        <Lock className="size-[16px]" aria-hidden />
        Sign in with password
      </Link>
    </>
  );
}
