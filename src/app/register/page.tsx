import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BadgeCheck,
  Calendar,
  Camera,
  Crown,
  Lock,
  Mail,
  Phone,
  Smartphone,
  Stethoscope,
  User,
  Users,
  UserCheck,
  LineChart,
  ClipboardList,
} from "lucide-react";
import { getCurrentUser, needsSetup } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { emailProvider } from "@/lib/email";
import { submitRegistration, submitPatientRegistration, verifyRegistration } from "@/app/actions/register";
import { AuthButton, AuthCard, AuthError, AuthInput, AuthLabel, AuthShell, Checkbox } from "@/components/auth/auth-ui";
import { PasswordInput } from "@/components/auth/password-input";
import { PasswordStrengthInput, ConfirmPasswordInput } from "@/components/auth/password-strength";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create your account" };

/** Sign-up. mode=patient → patient self-registration; default → clinic team. */
export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; step?: string; mode?: string }>;
}) {
  const me = await getCurrentUser();
  if (me) redirect(landingFor(me.role));
  const { error, step, mode } = await searchParams;

  if (mode === "patient") {
    return <PatientRegisterPage error={error} />;
  }

  const verify = emailProvider() !== null;
  const firstUser = await needsSetup();

  return (
    <AuthShell side="register">
      <div className="mx-auto my-auto w-full max-w-[540px] py-[12px]">
        <div className="mb-[16px] hidden items-center gap-[12px] lg:flex">
          <Image src="/brand/rf-logo.png" alt="" width={36} height={36} className="rounded-[8px]" />
          <div>
            <div className="flex items-center gap-[8px] text-[19px] font-bold tracking-[-0.02em] text-[#0d2b27]">
              RF Health
              <span className="rounded-full bg-surface px-[9px] py-[2px] text-[11px] font-semibold tracking-normal text-accent shadow-[var(--shadow-raised-sm)]">
                Hair &amp; Scalp
              </span>
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Patient management</div>
          </div>
        </div>

        {step === "verify" ? (
          <AuthCard
            title="Check your email"
            subtitle="We've sent a 6-digit code to the email you entered. It is valid for 10 minutes."
          >
            <AuthError message={error} />
            <form action={verifyRegistration} className="mt-[22px] space-y-[18px]">
              <div>
                <AuthLabel htmlFor="code" required>
                  Code
                </AuthLabel>
                <AuthInput
                  id="code"
                  name="code"
                  icon={Lock}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  placeholder="6-digit code"
                  className="tracking-[0.3em]"
                />
              </div>
              <AuthButton type="submit">
                <BadgeCheck className="size-[18px]" aria-hidden /> Confirm email &amp; create account
              </AuthButton>
              <Link
                href="/register"
                className="block text-center text-[14px] font-medium text-accent hover:underline"
              >
                Didn&rsquo;t get it? Fill in the form again
              </Link>
            </form>
          </AuthCard>
        ) : (
          <AuthCard
            title="Welcome to RF Health"
            subtitle={
              firstUser
                ? "Create the first account for your clinic."
                : "Create your account for Hair & Scalp. It takes a minute."
            }
          >
            {firstUser && (
              <div className="mt-[18px] flex gap-[12px] rounded-[14px] bg-surface p-[14px] shadow-[var(--shadow-inset)]">
                <Crown className="mt-[1px] size-[19px] shrink-0 text-accent" aria-hidden />
                <p className="text-[14px] leading-[21px] text-ink-2">
                  You&rsquo;re the first to sign up, so this account will be the{" "}
                  <span className="font-semibold text-ink">clinic owner</span>: you manage users, clinic settings and
                  billing. Doctors and staff sign up after you.
                </p>
              </div>
            )}
            <AuthError message={error} />
            <form action={submitRegistration} className="mt-[22px] space-y-[16px]">
              <div>
                <AuthLabel htmlFor="name" required>
                  {firstUser ? "Full name" : "Doctor or staff name"}
                </AuthLabel>
                <AuthInput
                  id="name"
                  name="name"
                  icon={User}
                  placeholder="Full Name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>
              <div>
                <AuthLabel htmlFor="mobile" required>
                  Mobile number
                </AuthLabel>
                <AuthInput
                  id="mobile"
                  name="mobile"
                  type="tel"
                  icon={Phone}
                  inputMode="tel"
                  placeholder="10-digit number"
                  autoComplete="tel-national"
                  pattern="[0-9 +]{10,14}"
                  required
                  maxLength={14}
                />
              </div>
              <div>
                <AuthLabel htmlFor="email" required>
                  Email address
                </AuthLabel>
                <AuthInput
                  id="email"
                  name="email"
                  type="email"
                  icon={Mail}
                  placeholder="doctor@clinic.com"
                  autoComplete="email"
                  required
                  maxLength={120}
                />
              </div>
              {!firstUser && (
                <fieldset>
                  <legend className="mb-[8px] text-[14.5px] font-semibold text-ink">
                    I am<span className="ml-[2px] text-critical" aria-hidden>*</span>
                  </legend>
                  <div className="grid grid-cols-2 gap-[10px]">
                    <RoleOption value="doctor" icon={Stethoscope} label="Doctor" hint="Dermatologist / trichologist" />
                    <RoleOption value="staff" icon={Users} label="Clinic staff" hint="Front desk, nurse, therapist" />
                  </div>
                </fieldset>
              )}
              <div>
                <AuthLabel htmlFor="password" required>
                  Create password
                </AuthLabel>
                <PasswordStrengthInput
                  id="password"
                  name="password"
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
                <p className="mt-[6px] text-[13px] text-ink-3">At least 10 characters, with letters and numbers.</p>
              </div>
              <div>
                <AuthLabel htmlFor="confirm_password" required>
                  Confirm password
                </AuthLabel>
                <ConfirmPasswordInput
                  id="confirm_password"
                  name="confirm_password"
                  watchName="password"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  maxLength={128}
                />
              </div>
              <Checkbox name="agree" required label="I work at this clinic, and only I will use this account." />
              <AuthButton type="submit">
                {verify ? (
                  <>
                    <Mail className="size-[18px]" aria-hidden /> Verify email &amp; continue
                  </>
                ) : (
                  "Create account"
                )}
              </AuthButton>
              <Link
                href="/login"
                className="block text-center text-[14px] font-medium text-accent hover:underline"
              >
                &larr; Back to sign in
              </Link>
            </form>
          </AuthCard>
        )}

        {/* Patient sign-up link */}
        <Link
          href="/register?mode=patient"
          className="mt-[14px] flex items-center gap-[14px] rounded-[20px] border border-white/60 bg-surface px-[20px] py-[14px] shadow-[var(--shadow-card)] hover:text-accent active:shadow-[var(--shadow-inset)]"
        >
          <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
            <Smartphone className="size-[18px]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[#0d2b27]">I&rsquo;m a patient</span>
            <span className="block text-[13px] text-ink-2">Register to access your personal hair care dashboard</span>
          </span>
        </Link>
      </div>
    </AuthShell>
  );
}

/* ─── Patient registration ─── */

function PatientRegisterPage({ error }: { error?: string }) {
  return (
    <main className="min-h-screen bg-surface lg:grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
      {/* Left panel */}
      <section className="relative overflow-hidden bg-surface">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-[180px] left-[35%] h-[520px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.7),transparent)]"
        />
        <div className="relative flex h-full flex-col px-[20px] py-[22px] sm:px-[40px] lg:min-h-screen lg:px-[64px] lg:py-[52px]">
          <PatientRegisterSide />
        </div>
      </section>

      {/* Right: form */}
      <section className="flex min-h-[70vh] flex-col px-[16px] py-[24px] sm:px-[32px] lg:min-h-screen lg:py-[28px]">
        <div className="mx-auto my-auto w-full max-w-[540px] py-[12px]">
          <div className="mb-[16px] hidden items-center gap-[12px] lg:flex">
            <Image src="/brand/rf-logo.png" alt="" width={36} height={36} className="rounded-[8px]" />
            <div>
              <div className="flex items-center gap-[8px] text-[19px] font-bold tracking-[-0.02em] text-[#0d2b27]">
                RF Health
                <span className="rounded-full bg-surface px-[9px] py-[2px] text-[11px] font-semibold tracking-normal text-accent shadow-[var(--shadow-raised-sm)]">
                  Patient App
                </span>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">Hair &amp; Scalp care</div>
            </div>
          </div>

          <AuthCard
            title="Create patient account"
            subtitle="Get access to your hair care dashboard, reminders and progress."
          >
            <AuthError message={error} />
            <form action={submitPatientRegistration} className="mt-[22px] space-y-[16px]">
              <div>
                <AuthLabel htmlFor="p-name" required>
                  Full name
                </AuthLabel>
                <AuthInput
                  id="p-name"
                  name="name"
                  icon={User}
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>
              <div>
                <AuthLabel htmlFor="p-mobile" required>
                  Mobile number
                </AuthLabel>
                <AuthInput
                  id="p-mobile"
                  name="mobile"
                  type="tel"
                  icon={Phone}
                  inputMode="tel"
                  placeholder="10-digit number"
                  autoComplete="tel-national"
                  pattern="[0-9 +]{10,14}"
                  required
                  maxLength={14}
                />
              </div>
              <div>
                <AuthLabel htmlFor="p-email" required>
                  Email address
                </AuthLabel>
                <AuthInput
                  id="p-email"
                  name="email"
                  type="email"
                  icon={Mail}
                  placeholder="you@email.com"
                  autoComplete="email"
                  required
                  maxLength={120}
                />
              </div>
              <div className="grid grid-cols-2 gap-[10px]">
                <div>
                  <AuthLabel htmlFor="p-age" required>
                    Age
                  </AuthLabel>
                  <AuthInput
                    id="p-age"
                    name="age"
                    type="number"
                    icon={Calendar}
                    inputMode="numeric"
                    placeholder="e.g. 32"
                    min={1}
                    max={110}
                    required
                  />
                </div>
                <div>
                  <AuthLabel htmlFor="p-sex" required>
                    Sex
                  </AuthLabel>
                  <div className="relative">
                    <UserCheck aria-hidden className="pointer-events-none absolute left-[14px] top-1/2 size-[17px] -translate-y-1/2 text-ink-3" />
                    <select
                      id="p-sex"
                      name="sex"
                      required
                      defaultValue=""
                      className="h-[48px] w-full appearance-none rounded-[12px] border border-line bg-surface pl-[42px] pr-[14px] text-[15px] text-ink shadow-[var(--shadow-inset)] focus:border-accent-border focus:outline-none focus:ring-[3px] focus:ring-accent/20"
                    >
                      <option value="" disabled>
                        Choose
                      </option>
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                      <option value="O">Other</option>
                    </select>
                  </div>
                </div>
              </div>
              <div>
                <AuthLabel htmlFor="p-pattern" required>
                  Hair loss type
                </AuthLabel>
                <div className="grid grid-cols-3 gap-[8px]">
                  <PatternOption value="male" label="Front / top" hint="Hairline & crown" />
                  <PatternOption value="female" label="Overall thinning" hint="All-over thinning" />
                  <PatternOption value="patchy" label="Patchy loss" hint="Round patches" />
                </div>
              </div>
              <div>
                <AuthLabel htmlFor="p-password" required>
                  Create password
                </AuthLabel>
                <PasswordStrengthInput
                  id="p-password"
                  name="password"
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
                <p className="mt-[6px] text-[13px] text-ink-3">At least 10 characters, with letters and numbers.</p>
              </div>
              <div>
                <AuthLabel htmlFor="p-confirm" required>
                  Confirm password
                </AuthLabel>
                <ConfirmPasswordInput
                  id="p-confirm"
                  name="confirm_password"
                  watchName="password"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  maxLength={128}
                />
              </div>
              <Checkbox
                name="agree"
                required
                label="I consent to receive my hair care information and reminders through this application."
              />
              <AuthButton type="submit">Create patient account</AuthButton>
              <Link
                href="/login?tab=patient"
                className="block text-center text-[14px] font-medium text-accent hover:underline"
              >
                &larr; Already have an account? Sign in
              </Link>
            </form>
          </AuthCard>

          <Link
            href="/register"
            className="mt-[14px] flex items-center gap-[14px] rounded-[20px] border border-white/60 bg-surface px-[20px] py-[14px] shadow-[var(--shadow-card)] hover:text-accent active:shadow-[var(--shadow-inset)]"
          >
            <span className="flex size-[40px] shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
              <Stethoscope className="size-[18px]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-[#0d2b27]">Clinic team sign-up</span>
              <span className="block text-[13px] text-ink-2">Doctors and staff register here</span>
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}

function PatternOption({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-[6px] rounded-[14px] border border-line-2 bg-white p-[10px] text-center has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-accent/20">
      <input type="radio" name="pattern" value={value} required className="sr-only" />
      <span className="block text-[13px] font-semibold text-ink">{label}</span>
      <span className="block text-[11.5px] leading-[15px] text-ink-3">{hint}</span>
    </label>
  );
}

/* ─── Clinic-side feature list ─── */

function RoleOption({
  value,
  icon: Icon,
  label,
  hint,
}: {
  value: string;
  icon: typeof User;
  label: string;
  hint: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-[10px] rounded-[14px] border border-line-2 bg-white p-[12px] has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-accent/20">
      <input type="radio" name="role" value={value} required className="sr-only" />
      <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[10px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
        <Icon className="size-[17px]" aria-hidden />
      </span>
      <span>
        <span className="block text-[14.5px] font-semibold text-ink">{label}</span>
        <span className="block text-[12.5px] leading-[16px] text-ink-3">{hint}</span>
      </span>
    </label>
  );
}

function PatientRegisterSide() {
  const features = [
    { icon: ClipboardList, label: "Pre-visit questionnaire" },
    { icon: Camera,        label: "Monthly progress photos" },
    { icon: Calendar,      label: "Upcoming reviews" },
    { icon: LineChart,     label: "Hair progress gallery" },
    { icon: Smartphone,    label: "Dose reminders" },
    { icon: UserCheck,     label: "Personal health record" },
  ];
  return (
    <>
      <div className="flex items-center gap-[16px]">
        <Image
          src="/brand/rf-logo.png"
          alt="RF Health"
          width={64}
          height={64}
          priority
          className="size-[56px] shrink-0 drop-shadow-[0_2px_6px_rgb(4_60_40/0.18)] lg:size-[64px]"
        />
        <div>
          <div className="text-[26px] font-bold leading-none tracking-[-0.035em] text-[#0d2b27] lg:text-[32px]">
            RF Health
          </div>
          <div className="mt-[8px] text-[11.5px] font-semibold uppercase tracking-[0.16em] text-accent lg:text-[13px]">
            Hair &amp; Scalp · Patient App
          </div>
        </div>
      </div>
      <div className="hidden flex-1 flex-col justify-center py-[40px] lg:flex">
        <span className="inline-flex w-fit items-center gap-[6px] rounded-full bg-surface px-[14px] py-[6px] shadow-[var(--shadow-raised-sm)] text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
          <span className="size-[6px] rounded-full bg-accent" /> Your personal care dashboard
        </span>
        <p className="mt-[18px] text-[36px] font-bold leading-[1.12] tracking-[-0.035em] text-[#0d2b27]">
          Your hair care,{" "}
          <span className="text-accent">in your hands.</span>
        </p>
        <p className="mt-[14px] max-w-[520px] text-[15px] leading-[24px] text-ink-2">
          Track your treatment, log doses, take monthly photos and see your hair progress — all in one place.
        </p>
        <div className="mt-[26px] grid max-w-[620px] grid-cols-2 gap-[10px] xl:grid-cols-3">
          {features.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center gap-[10px] rounded-[14px] bg-surface px-[12px] py-[11px] shadow-[var(--shadow-raised-sm)]"
            >
              <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[10px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
                <Icon className="size-[16px]" aria-hidden />
              </span>
              <span className="text-[13px] font-medium leading-[17px] text-ink">{label}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden lg:block">
        <p className="text-[17px] font-medium text-ink-2">Your treatment. Your progress. Your data.</p>
        <div className="my-[16px] h-px w-[44px] bg-accent-border" />
        <div className="flex items-center gap-[10px] text-[14px] text-accent">
          <Image src="/brand/rf-logo.png" alt="" width={26} height={26} className="rounded-[5px]" />
          A product of RF Health
        </div>
      </div>
    </>
  );
}
