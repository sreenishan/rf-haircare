import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, Crown, FlaskConical, Mail, Stethoscope, User, Users } from "lucide-react";
import { getCurrentUser, needsSetup } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { emailProvider, getLastDevEmailCode } from "@/lib/email";
import { getLastDevSmsCode, smsProvider } from "@/lib/sms";
import { submitRegistration, submitPatientRegistration, verifyPatientRegistration, verifyRegistration } from "@/app/actions/register";
import { AuthButton, AuthCard, AuthError, AuthFoot, AuthInput, AuthLabel, AuthShell, Checkbox } from "@/components/auth/auth-ui";
import { authControl } from "@/components/auth/styles";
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
    return <PatientRegisterPage error={error} step={step} />;
  }

  const verify = emailProvider() !== null;
  const firstUser = await needsSetup();

  return (
    <AuthShell wide>
        {step === "verify" ? (
          <AuthCard
            title="Check your email"
            subtitle="We've sent a 6-digit code to the email you entered. It is valid for 10 minutes."
          >
            <AuthError message={error} />
            {emailProvider() === "console" && getLastDevEmailCode() && (
              <div className="mt-[18px] flex items-start gap-[10px] rounded-[12px] border border-amber-200 bg-amber-50 px-[14px] py-[11px] text-[13.5px] text-amber-800">
                <FlaskConical className="mt-[1px] size-[16px] shrink-0" aria-hidden />
                <span><span className="font-semibold">Dev mode — your code:</span> <span className="font-mono tracking-[0.2em]">{getLastDevEmailCode()}</span></span>
              </div>
            )}
            <form action={verifyRegistration} className="mt-[22px] space-y-[18px]">
              <div>
                <AuthLabel htmlFor="code">
                  Code
                </AuthLabel>
                <AuthInput
                  id="code"
                  name="code"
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
                <BadgeCheck className="size-[18px]" aria-hidden /> Confirm email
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
            title={firstUser ? "Set up your clinic" : "Join your clinic"}
            subtitle={
              firstUser
                ? "Create the first account for your clinic."
                : "You need the clinic code from the clinic owner."
            }
          >
            {firstUser && (
              <div className="mt-[18px] flex gap-[12px] rounded-[14px] border border-white/20 bg-white/[0.075] p-[14px]">
                <Crown className="mt-[1px] size-[19px] shrink-0 text-accent" aria-hidden />
                <p className="text-[14px] leading-[21px] text-ink-2">
                  You&rsquo;re the first to sign up, so this account will be the{" "}
                  <span className="font-semibold text-ink">clinic owner</span>: you manage users, clinic settings and
                  billing. Doctors and staff sign up after you, with a code you give them.
                </p>
              </div>
            )}
            <AuthError message={error} />
            <form action={submitRegistration} className="mt-[24px] grid gap-x-[14px] gap-y-[16px] sm:grid-cols-2 sm:[&>:not(.half)]:col-span-2">
              <div className="half">
                <AuthLabel htmlFor="name">
                  Full name
                </AuthLabel>
                <AuthInput
                  id="name"
                  name="name"
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>
              <div className="half">
                <AuthLabel htmlFor="mobile">
                  Mobile number
                </AuthLabel>
                <AuthInput
                  id="mobile"
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  placeholder="10-digit number"
                  autoComplete="tel-national"
                  pattern="[0-9 +]{10,14}"
                  required
                  maxLength={14}
                />
              </div>
              <div>
                <AuthLabel htmlFor="email">
                  Email address
                </AuthLabel>
                <AuthInput
                  id="email"
                  name="email"
                  type="email"
                  placeholder="doctor@clinic.com"
                  autoComplete="email"
                  required
                  maxLength={120}
                />
              </div>
              {!firstUser && (
                <div>
                  <AuthLabel htmlFor="clinic_code">
                    Clinic code
                  </AuthLabel>
                  <AuthInput
                    id="clinic_code"
                    name="clinic_code"
                    placeholder="XXXX-XXXX"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    required
                    maxLength={12}
                    className="uppercase tracking-[0.12em]"
                  />
                </div>
              )}
              {!firstUser && (
                <fieldset>
                  <legend className="mb-[8px] text-[14.5px] font-semibold text-ink">
                    I am
                  </legend>
                  <div className="grid grid-cols-2 gap-[14px]">
                    <RoleOption value="doctor" icon={Stethoscope} label="Doctor" hint="Dermatologist / trichologist" />
                    <RoleOption value="staff" icon={Users} label="Clinic staff" hint="Front desk, nurse, therapist" />
                  </div>
                </fieldset>
              )}
              <div className="half">
                <AuthLabel htmlFor="password">
                  Create password
                </AuthLabel>
                <PasswordStrengthInput
                  id="password"
                  name="password"
                  placeholder="New password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
                <p className="mt-[6px] text-[13px] text-ink-3">10+ characters, with letters and numbers.</p>
              </div>
              <div className="half">
                <AuthLabel htmlFor="confirm_password">
                  Confirm password
                </AuthLabel>
                <ConfirmPasswordInput
                  id="confirm_password"
                  name="confirm_password"
                  watchName="password"
                  placeholder="Type it again"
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
            </form>
          </AuthCard>
        )}

        <AuthFoot>
          <p>Already have an account? <Link href="/login">Sign in</Link></p>
          <p>Are you a patient? <Link href="/register?mode=patient">Create a patient account</Link></p>
        </AuthFoot>
    </AuthShell>
  );
}

/* ─── Patient registration ─── */

function PatientRegisterPage({ error, step }: { error?: string; step?: string }) {
  const devCode = smsProvider() === "console" ? getLastDevSmsCode() : null;
  return (
    <AuthShell wide>
          {step === "verify" ? (
          <AuthCard
            title="Confirm your mobile number"
            subtitle="We've sent a 6-digit code by SMS to the number you entered. It is valid for 10 minutes."
          >
            <AuthError message={error} />
            {devCode && (
              <div className="mt-[18px] flex items-start gap-[10px] rounded-[12px] border border-amber-200 bg-amber-50 px-[14px] py-[11px] text-[13.5px] text-amber-800">
                <FlaskConical className="mt-[1px] size-[16px] shrink-0" aria-hidden />
                <span><span className="font-semibold">Dev mode — your code:</span> <span className="font-mono tracking-[0.2em]">{devCode}</span></span>
              </div>
            )}
            <form action={verifyPatientRegistration} className="mt-[22px] space-y-[18px]">
              <div>
                <AuthLabel htmlFor="code">Code</AuthLabel>
                <AuthInput id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required placeholder="6-digit code" className="tracking-[0.3em]" />
              </div>
              <AuthButton type="submit">Confirm and create account</AuthButton>
              <Link href="/register?mode=patient" className="block text-center text-[14px] font-medium text-accent hover:underline">Didn&rsquo;t get it? Fill in the form again</Link>
            </form>
          </AuthCard>
          ) : (
          <AuthCard
            title="Create patient account"
            subtitle="Get access to your hair care dashboard, reminders and progress."
          >
            <AuthError message={error} />
            <form action={submitPatientRegistration} className="mt-[24px] grid gap-x-[14px] gap-y-[16px] sm:grid-cols-2 sm:[&>:not(.half)]:col-span-2">
              <div className="half">
                <AuthLabel htmlFor="p-name">
                  Full name
                </AuthLabel>
                <AuthInput
                  id="p-name"
                  name="name"
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                />
              </div>
              <div className="half">
                <AuthLabel htmlFor="p-mobile">
                  Mobile number
                </AuthLabel>
                <AuthInput
                  id="p-mobile"
                  name="mobile"
                  type="tel"
                  inputMode="tel"
                  placeholder="10-digit number"
                  autoComplete="tel-national"
                  pattern="[0-9 +]{10,14}"
                  required
                  maxLength={14}
                />
              </div>
              <div>
                <AuthLabel htmlFor="p-email">
                  Email address
                </AuthLabel>
                <AuthInput
                  id="p-email"
                  name="email"
                  type="email"
                  placeholder="you@email.com"
                  autoComplete="email"
                  required
                  maxLength={120}
                />
              </div>
              <div className="grid grid-cols-2 gap-[14px]">
                <div>
                  <AuthLabel htmlFor="p-age">
                    Age
                  </AuthLabel>
                  <AuthInput
                    id="p-age"
                    name="age"
                    type="number"
                    inputMode="numeric"
                    placeholder="e.g. 32"
                    min={1}
                    max={110}
                    required
                  />
                </div>
                <div>
                  <AuthLabel htmlFor="p-sex">
                    Sex
                  </AuthLabel>
                  <div className="relative">
                    <select
                      id="p-sex"
                      name="sex"
                      required
                      defaultValue=""
                      className={`${authControl} px-[11px] [&>option]:bg-[#164734]`}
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
                <AuthLabel htmlFor="p-pattern">
                  Hair loss type
                </AuthLabel>
                <div className="grid grid-cols-3 gap-[8px]">
                  <PatternOption value="male" label="Front / top" hint="Hairline & crown" />
                  <PatternOption value="female" label="Overall thinning" hint="All-over thinning" />
                  <PatternOption value="patchy" label="Patchy loss" hint="Round patches" />
                </div>
              </div>
              <div className="half">
                <AuthLabel htmlFor="p-password">
                  Create password
                </AuthLabel>
                <PasswordStrengthInput
                  id="p-password"
                  name="password"
                  placeholder="New password"
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                />
                <p className="mt-[6px] text-[13px] text-ink-3">10+ characters, with letters and numbers.</p>
              </div>
              <div className="half">
                <AuthLabel htmlFor="p-confirm">
                  Confirm password
                </AuthLabel>
                <ConfirmPasswordInput
                  id="p-confirm"
                  name="confirm_password"
                  watchName="password"
                  placeholder="Type it again"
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
              <AuthButton type="submit">Send code to my mobile</AuthButton>
            </form>
          </AuthCard>
          )}

          <AuthFoot>
            <p>Already have an account? <Link href="/login?tab=patient">Sign in</Link></p>
            <p>Doctor or clinic staff? <Link href="/register">Join your clinic</Link></p>
          </AuthFoot>
    </AuthShell>
  );
}

function PatternOption({ value, label, hint }: { value: string; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-[6px] rounded-[14px] border border-line-2 bg-white p-[10px] text-center has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-accent/20">
      <input type="radio" name="pattern" value={value} required className="sr-only" />
      <span className="block text-[13px] font-semibold text-ink">{label}</span>
      <span className="block text-[12.5px] leading-[16px] text-ink-3">{hint}</span>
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
      <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-accent">
        <Icon className="size-[17px]" aria-hidden />
      </span>
      <span>
        <span className="block text-[14.5px] font-semibold text-ink">{label}</span>
        <span className="block text-[12.5px] leading-[16px] text-ink-3">{hint}</span>
      </span>
    </label>
  );
}
