import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  BellRing,
  CalendarClock,
  Camera,
  Check,
  ClipboardList,
  FileLock2,
  History,
  LineChart,
  Package,
  QrCode,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserCheck,
  Video,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { landingFor } from "@/lib/access";
import { Reveal } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = {
  title: { absolute: "RF Health · Hair & Scalp" },
  description: "Clinic software and a patient app that follow each hair patient from the first visit to visible results.",
};

const EASE = "ease-[cubic-bezier(0.32,0.72,0,1)]";
const raised = "shadow-[var(--shadow-card)]";
const raisedSm = "shadow-[var(--shadow-raised-sm)]";
const inset = "shadow-[var(--shadow-inset)]";
const insetSm = "shadow-[var(--shadow-inset-sm)]";

/** Public home page. Signed-in users go straight to their workspace. */
export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/account?first=1" : landingFor(user.role));
  const primary = { href: "/login", label: "Sign in" };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface text-ink">
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[560px] bg-[radial-gradient(60%_60%_at_70%_0%,rgb(255_255_255/0.85),transparent)]" />

      <Nav primary={primary} />

      <main className="relative">
        {/* Hero: editorial split */}
        <section className="mx-auto grid max-w-[1180px] items-center gap-[48px] px-[16px] pb-[72px] pt-[56px] sm:px-[28px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-[56px] lg:pb-[120px] lg:pt-[88px]">
          <div>
            <Eyebrow>RF Health · Hair &amp; Scalp</Eyebrow>
            <h1 className="mt-[22px] text-[40px] font-bold leading-[1.04] tracking-[-0.045em] text-[#0d2b27] sm:text-[54px] lg:text-[64px]">
              From the first visit
              <br className="hidden sm:block" /> to <span className="text-accent">visible results.</span>
            </h1>
            <p className="mt-[22px] max-w-[540px] text-[17px] leading-[28px] text-ink-2">
              Clinic software and a patient app for hair and scalp care. A structured case sheet, guided standard
              photos, treatment packages and timed reviews in the clinic; reminders, home photos and doctor-released
              progress for the patient.
            </p>
            <div className="mt-[34px] flex flex-wrap items-center gap-[14px]">
              <PrimaryCta href={primary.href}>{primary.label}</PrimaryCta>
              {(
                <Link
                  href="/register"
                  className={cn("inline-flex h-[54px] items-center rounded-full bg-surface px-[26px] text-[15px] font-semibold text-[#0d2b27] transition-[transform,box-shadow] duration-300 hover:text-accent active:scale-[0.98]", raisedSm, EASE)}
                >
                  Sign up
                </Link>
              )}
            </div>
            <Link href="/login?tab=patient" className="mt-[22px] inline-flex items-center gap-[8px] text-[14.5px] font-medium text-ink-2 hover:text-accent">
              <QrCode className="size-[17px] text-accent" aria-hidden />
              A patient? Sign in with the QR code from your clinic
            </Link>
          </div>
          <HeroVisual />
        </section>

        {/* Features: asymmetrical bento */}
        <section id="features" className="mx-auto max-w-[1180px] scroll-mt-[110px] px-[16px] py-[72px] sm:px-[28px] lg:py-[112px]">
          <Reveal>
            <SectionHead eyebrow="In the clinic" title="Everything a hair service needs, in one record." text="Built around how dermatologists and trichologists actually follow a hair patient, with every clinical list set by your own doctors." />
          </Reveal>
          <div className="mt-[44px] grid grid-cols-1 gap-[22px] lg:grid-cols-12">
            <Reveal className="lg:col-span-7 lg:row-span-2">
              <Bezel className="h-full">
                <TileHead icon={Camera} title="Guided standard photos" />
                <p className="mt-[10px] max-w-[460px] text-[15px] leading-[24px] text-ink-2">
                  An on-screen outline for every view, a quality check for light and sharpness before saving, and
                  alignment to the baseline, so month three can be compared fairly with day one.
                </p>
                <div className="mt-[24px] grid grid-cols-3 gap-[12px] sm:grid-cols-5">
                  {["Hairline", "Crown", "Vertex", "Left temple", "Right temple"].map((v, i) => (
                    <div key={v} className={cn("rounded-[16px] bg-surface p-[10px] text-center", i < 3 ? insetSm : raisedSm)}>
                      <ScalpGlyph variant={i} />
                      <div className="mt-[6px] text-[11.5px] font-medium text-ink-2">{v}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-[18px] flex flex-wrap gap-[10px]">
                  {["Light OK", "Sharp", "Aligned to baseline"].map((t) => (
                    <span key={t} className={cn("inline-flex items-center gap-[6px] rounded-full bg-surface px-[12px] py-[6px] text-[12.5px] font-medium text-ok", insetSm)}>
                      <Check className="size-[14px]" aria-hidden /> {t}
                    </span>
                  ))}
                </div>
              </Bezel>
            </Reveal>
            <Reveal delay={80} className="lg:col-span-5">
              <Bezel className="h-full">
                <TileHead icon={Stethoscope} title="Case sheet & grading" />
                <p className="mt-[10px] text-[15px] leading-[24px] text-ink-2">Pull test, scalp findings, trichoscopy and diagnosis, with Norwood, Ludwig, Sinclair and SALT grading over time.</p>
              </Bezel>
            </Reveal>
            <Reveal delay={140} className="lg:col-span-5">
              <Bezel className="h-full">
                <TileHead icon={ClipboardList} title="Plans & prescriptions" />
                <p className="mt-[10px] text-[15px] leading-[24px] text-ink-2">Regimens and lab panels from your doctors&rsquo; own templates, printed on your letterhead. The software never picks a drug or a diagnosis.</p>
              </Bezel>
            </Reveal>
            <Reveal className="lg:col-span-4">
              <Bezel className="h-full">
                <TileHead icon={Package} title="Packages & sessions" />
                <p className="mt-[10px] text-[15px] leading-[24px] text-ink-2">PRP, GFC, microneedling and laser packages with part payments, invoices and session logs.</p>
              </Bezel>
            </Reveal>
            <Reveal delay={80} className="lg:col-span-4">
              <Bezel className="h-full">
                <TileHead icon={CalendarClock} title="Timed reviews" />
                <p className="mt-[10px] text-[15px] leading-[24px] text-ink-2">Booked automatically at the weeks your doctors choose. Missed reviews are flagged until they are rebooked.</p>
              </Bezel>
            </Reveal>
            <Reveal delay={140} className="lg:col-span-4">
              <Bezel className="h-full">
                <TileHead icon={Video} title="Online reviews" />
                <p className="mt-[10px] text-[15px] leading-[24px] text-ink-2">Patients who find travel hard can switch a review to video, with identity and consent confirmed first.</p>
              </Bezel>
            </Reveal>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-[1180px] scroll-mt-[110px] px-[16px] py-[72px] sm:px-[28px] lg:py-[112px]">
          <Reveal>
            <SectionHead eyebrow="How it works" title="Three steps, every patient." />
          </Reveal>
          <ol className="mt-[44px] grid gap-[22px] md:grid-cols-3">
            {[
              { n: "01", t: "Enrol and record the baseline", d: "Intake questionnaire, case sheet, grade and the full set of standard photos at the first visit." },
              { n: "02", t: "Treat and track", d: "A plan the patient follows in the app, sessions logged against packages, doses logged at home." },
              { n: "03", t: "Review and share progress", d: "Timed reviews compare like with like. The doctor releases before-and-after photos with a note." },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 90}>
                <li className={cn("h-full list-none rounded-[26px] bg-surface p-[26px]", raised)}>
                  <span className={cn("inline-flex size-[48px] items-center justify-center rounded-[16px] bg-surface text-[15px] font-bold tracking-[-0.02em] text-accent", inset)}>{s.n}</span>
                  <h3 className="mt-[20px] text-[19px] font-semibold tracking-[-0.02em] text-[#0d2b27]">{s.t}</h3>
                  <p className="mt-[8px] text-[15px] leading-[24px] text-ink-2">{s.d}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* Patient app */}
        <section id="app" className="mx-auto grid max-w-[1180px] scroll-mt-[110px] items-center gap-[48px] px-[16px] py-[72px] sm:px-[28px] lg:grid-cols-2 lg:gap-[72px] lg:py-[112px]">
          <Reveal className="order-2 lg:order-1">
            <PhoneMock />
          </Reveal>
          <Reveal delay={80} className="order-1 lg:order-2">
            <SectionHead eyebrow="For patients" title="The patient app keeps treatment on track." text="Patients activate it with the QR code shown at the clinic. No app store, no password to remember." />
            <ul className="mt-[30px] space-y-[14px]">
              {[
                { icon: BellRing, t: "Dose reminders", d: "Tap Taken after each dose; the doctor sees adherence before the review." },
                { icon: Camera, t: "Monthly home photos", d: "The same guided views, checked for light and focus before they are sent." },
                { icon: LineChart, t: "Progress the doctor releases", d: "Before-and-after photos lined up fairly, with the doctor's note." },
                { icon: Smartphone, t: "Reviews and refills", d: "See the next review, switch to video, and reorder prescribed products." },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="flex gap-[16px]">
                  <span className={cn("flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-surface text-accent", raisedSm)}>
                    <Icon className="size-[19px]" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[16px] font-semibold text-[#0d2b27]">{t}</span>
                    <span className="block text-[14.5px] leading-[22px] text-ink-2">{d}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* Privacy */}
        <section id="privacy" className="mx-auto max-w-[1180px] scroll-mt-[110px] px-[16px] py-[72px] sm:px-[28px] lg:py-[112px]">
          <Reveal>
            <Bezel>
              <div className="grid gap-[36px] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center">
                <div>
                  <Eyebrow>Privacy &amp; trust</Eyebrow>
                  <h2 className="mt-[18px] text-[30px] font-bold leading-[1.12] tracking-[-0.035em] text-[#0d2b27] sm:text-[38px]">Patient photos are sensitive. We treat them that way.</h2>
                  <p className="mt-[14px] text-[15.5px] leading-[25px] text-ink-2">
                    Built for India&rsquo;s DPDP Act from day one: consent per purpose, logged exports, erasure and breach
                    reporting. AI that would grade or measure hair is held back until it has a regulatory assessment.
                  </p>
                </div>
                <div className="grid gap-[14px] sm:grid-cols-2">
                  {[
                    { icon: ShieldCheck, t: "Consent per purpose", d: "Clinical record, teaching and research, each revocable." },
                    { icon: UserCheck, t: "Personal accounts", d: "Everyone signs in with their own login; the owner can switch anyone off." },
                    { icon: FileLock2, t: "Role-based access", d: "Doctors, staff, owners and patients see only their part." },
                    { icon: History, t: "Every change logged", d: "Views, edits and exports are kept in an activity log." },
                  ].map(({ icon: Icon, t, d }) => (
                    <div key={t} className={cn("rounded-[20px] bg-surface p-[18px]", inset)}>
                      <Icon className="size-[20px] text-accent" aria-hidden />
                      <div className="mt-[10px] text-[15px] font-semibold text-[#0d2b27]">{t}</div>
                      <div className="mt-[2px] text-[13.5px] leading-[20px] text-ink-2">{d}</div>
                    </div>
                  ))}
                </div>
              </div>
            </Bezel>
          </Reveal>
        </section>

        {/* Closing call to action */}
        <section className="mx-auto max-w-[1180px] px-[16px] pb-[96px] pt-[24px] sm:px-[28px]">
          <Reveal>
            <div className={cn("flex flex-col items-start justify-between gap-[26px] rounded-[32px] bg-surface px-[28px] py-[40px] sm:px-[44px] md:flex-row md:items-center", raised)}>
              <div>
                <h2 className="text-[28px] font-bold tracking-[-0.035em] text-[#0d2b27] sm:text-[34px]">Ready when your clinic is.</h2>
                <p className="mt-[8px] text-[15.5px] text-ink-2">
                  "Sign in, or create your account in a minute."
                </p>
              </div>
              <div className="flex flex-wrap gap-[14px]">
                <PrimaryCta href={primary.href}>{primary.label}</PrimaryCta>
                {(
                  <Link href="/register" className={cn("inline-flex h-[54px] items-center rounded-full bg-surface px-[26px] text-[15px] font-semibold text-[#0d2b27] hover:text-accent active:scale-[0.98]", raisedSm)}>
                    Sign up
                  </Link>
                )}
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1180px] flex-col gap-[14px] px-[16px] pb-[40px] text-[13.5px] text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-[28px]">
        <div className="flex items-center gap-[10px]">
          <Image src="/brand/rf-logo.png" alt="" width={26} height={26} />
          <span>A product of RF Health</span>
        </div>
        <div className="flex flex-wrap gap-x-[20px] gap-y-[6px]">
          <Link href="/login" className="hover:text-accent">Clinic sign-in</Link>
          <Link href="/login?tab=patient" className="hover:text-accent">Patient app</Link>
          <Link href="/register" className="hover:text-accent">Sign up</Link>
        </div>
      </footer>
    </div>
  );
}

/* ---------- Pieces ---------- */

function Nav({ primary }: { primary: { href: string; label: string } }) {
  return (
    <header className="sticky top-[14px] z-30 px-[12px] pt-[14px]">
      <nav
        aria-label="Main"
        className={cn("mx-auto flex h-[62px] max-w-[1120px] items-center gap-[10px] rounded-full bg-surface/85 pl-[10px] pr-[8px] backdrop-blur-md", raised)}
      >
        <Link href="/" className="flex items-center gap-[10px] rounded-full pr-[10px]" aria-label="RF Health Hair & Scalp, home">
          <Image src="/brand/rf-logo.png" alt="" width={40} height={40} priority />
          <span className="leading-tight">
            <span className="block text-[15.5px] font-bold tracking-[-0.02em] text-[#0d2b27]">RF Health</span>
            <span className="block text-[11.5px] font-medium text-accent">Hair &amp; Scalp</span>
          </span>
        </Link>
        <div className="ml-auto hidden items-center gap-[4px] md:flex">
          {[
            ["#features", "Features"],
            ["#how", "How it works"],
            ["#app", "Patient app"],
            ["#privacy", "Privacy"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="rounded-full px-[14px] py-[8px] text-[14px] font-medium text-ink-2 hover:text-ink hover:shadow-[var(--shadow-inset-sm)]">
              {label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-[8px] md:ml-[8px]">
          {(
            <Link href="/register" className="hidden rounded-full px-[14px] py-[8px] text-[14px] font-medium text-ink-2 hover:text-accent sm:inline-flex">
              Sign up
            </Link>
          )}
          <Link
            href={primary.href}
            className="inline-flex h-[46px] items-center rounded-full bg-accent px-[20px] text-[14.5px] font-semibold text-white shadow-[var(--shadow-accent)] hover:bg-accent-hover active:scale-[0.98]"
          >
            {primary.label}
          </Link>
        </div>
      </nav>
    </header>
  );
}

function PrimaryCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex h-[54px] items-center gap-[14px] rounded-full bg-accent pl-[26px] pr-[7px] text-[15.5px] font-semibold text-white shadow-[var(--shadow-accent)] transition-[transform,background-color] duration-300 hover:bg-accent-hover active:scale-[0.98]", EASE)}
    >
      {children}
      <span className={cn("flex size-[40px] items-center justify-center rounded-full bg-white/15 transition-transform duration-500 group-hover:-translate-y-[1px] group-hover:translate-x-[2px] group-hover:scale-105", EASE)}>
        <ArrowUpRight className="size-[18px]" aria-hidden />
      </span>
    </Link>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-[8px] rounded-full bg-surface px-[14px] py-[6px] text-[11px] font-semibold uppercase tracking-[0.18em] text-accent", raisedSm)}>
      <span className="size-[6px] rounded-full bg-accent" aria-hidden />
      {children}
    </span>
  );
}

function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-[680px]">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-[18px] text-[32px] font-bold leading-[1.1] tracking-[-0.038em] text-[#0d2b27] sm:text-[42px]">{title}</h2>
      {text && <p className="mt-[14px] text-[16px] leading-[26px] text-ink-2">{text}</p>}
    </div>
  );
}

/** Double bezel: a pressed-in tray holding a raised plate. */
function Bezel({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[32px] bg-surface p-[7px]", insetSm, className)}>
      <div className={cn("h-full rounded-[26px] border border-white/60 bg-surface p-[24px] sm:p-[30px]", raised)}>{children}</div>
    </div>
  );
}

function TileHead({ icon: Icon, title }: { icon: LucideIcon; title: string }) {
  return (
    <div className="flex items-center gap-[14px]">
      <span className={cn("flex size-[46px] shrink-0 items-center justify-center rounded-[15px] bg-surface text-accent", inset)}>
        <Icon className="size-[20px]" aria-hidden />
      </span>
      <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#0d2b27]">{title}</h3>
    </div>
  );
}

/** A simple head-and-hair outline for the photo views. */
function ScalpGlyph({ variant }: { variant: number }) {
  const hair = ["M14 22c2-9 8-13 18-13s16 4 18 13", "M16 30c3-12 9-17 16-17s13 5 16 17", "M20 26c2-8 7-12 12-12s10 4 12 12", "M18 24c4-8 10-12 18-11", "M46 24c-4-8-10-12-18-11"][variant];
  return (
    <svg viewBox="0 0 64 56" className="mx-auto h-[38px] w-full" aria-hidden>
      <ellipse cx="32" cy="32" rx="18" ry="20" fill="none" stroke="#9fb0c2" strokeWidth="1.6" />
      <path d={hair} fill="none" stroke="#0f766e" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Hero: a stack of the app's own cards, drawn in markup. */
function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[520px]" aria-hidden>
      <div className={cn("rounded-[34px] bg-surface p-[8px]", insetSm)}>
        <div className={cn("rounded-[28px] border border-white/60 bg-surface p-[22px] sm:p-[26px]", raised)}>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-3">Today&rsquo;s treatment</div>
              <div className="mt-[4px] text-[19px] font-semibold tracking-[-0.02em] text-[#0d2b27]">Week 6 · Ravi K.</div>
            </div>
            <ProgressRing value={67} />
          </div>
          <div className={cn("mt-[18px] h-[9px] overflow-hidden rounded-full bg-surface", insetSm)}>
            <div className="h-full w-2/3 rounded-full bg-accent" />
          </div>
          <ul className="mt-[18px] space-y-[12px]">
            {[
              { t: "09:00", n: "Minoxidil 5%", d: "1 ml to the scalp", done: true },
              { t: "21:00", n: "Minoxidil 5%", d: "1 ml to the scalp", done: true },
              { t: "21:00", n: "Finasteride 1 mg", d: "1 tablet", done: false },
            ].map((x, i) => (
              <li key={i} className="flex items-center gap-[12px]">
                <span className="w-[44px] text-[13px] font-medium text-ink-2">{x.t}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[14.5px] font-medium", x.done ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink")}>{x.n}</span>
                  <span className="block text-[12.5px] text-ink-3">{x.d}</span>
                </span>
                <span className={cn("inline-flex h-[36px] min-w-[78px] items-center justify-center gap-[5px] rounded-full bg-surface px-[12px] text-[13px] font-medium", x.done ? cn("text-ok", insetSm) : cn("text-accent", raisedSm))}>
                  {x.done ? <><Check className="size-[14px]" /> Done</> : "Taken"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={cn("absolute -bottom-[62px] -left-[10px] hidden w-[230px] rounded-[24px] border border-white/60 bg-surface p-[16px] sm:block xl:-left-[44px]", "shadow-[var(--shadow-pop)]")}>
        <div className="flex items-center gap-[12px]">
          <span className={cn("flex size-[40px] items-center justify-center rounded-[13px] bg-surface text-accent", insetSm)}>
            <CalendarClock className="size-[18px]" />
          </span>
          <div>
            <div className="text-[14px] font-semibold text-[#0d2b27]">12-week review</div>
            <div className="text-[12.5px] text-ink-3">In 6 weeks · At the clinic</div>
          </div>
        </div>
      </div>

      <div className={cn("absolute -right-[8px] -top-[30px] hidden rounded-[22px] border border-white/60 bg-surface px-[16px] py-[12px] sm:block xl:-right-[30px]", "shadow-[var(--shadow-pop)]")}>
        <div className="flex items-center gap-[8px] text-[13px] font-medium text-ok">
          <Camera className="size-[16px]" /> Baseline photos · 5 of 5
        </div>
      </div>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative flex size-[74px] items-center justify-center rounded-full bg-surface", raisedSm)}>
      <svg viewBox="0 0 64 64" className="absolute inset-[6px]">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#d4dce5" strokeWidth="5" />
        <circle cx="32" cy="32" r={r} fill="none" stroke="#0f766e" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 32 32)" />
      </svg>
      <span className="relative text-[13px] font-bold text-[#0d2b27]">2/3</span>
    </div>
  );
}

function PhoneMock() {
  return (
    <div className="mx-auto w-full max-w-[330px]" aria-hidden>
      <div className={cn("rounded-[46px] bg-surface p-[10px]", raised)}>
        <div className={cn("rounded-[38px] bg-surface px-[16px] pb-[18px] pt-[14px]", inset)}>
          <div className={cn("mx-auto h-[6px] w-[70px] rounded-full bg-surface", insetSm)} />
          <div className="mt-[16px] flex items-center gap-[10px]">
            <Image src="/brand/rf-logo.png" alt="" width={30} height={30} />
            <div className="leading-tight">
              <div className="text-[13px] font-semibold text-[#0d2b27]">Your clinic</div>
              <div className="text-[11px] text-accent">Hair &amp; Scalp care</div>
            </div>
          </div>
          <div className="mt-[16px] text-[21px] font-bold tracking-[-0.02em] text-[#0d2b27]">Hello, Ravi</div>
          <div className="text-[12.5px] text-ink-3">Week 6 of your hair treatment</div>
          <div className={cn("mt-[14px] rounded-[20px] bg-surface p-[14px]", raisedSm)}>
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-semibold text-[#0d2b27]">Today</span>
              <span className="text-ink-3">2 of 3 done</span>
            </div>
            <div className={cn("mt-[10px] h-[7px] overflow-hidden rounded-full bg-surface", insetSm)}>
              <div className="h-full w-2/3 rounded-full bg-accent" />
            </div>
            {["Minoxidil 5%", "Finasteride 1 mg"].map((n, i) => (
              <div key={n} className="mt-[10px] flex items-center justify-between text-[12.5px]">
                <span className={i === 0 ? "text-ink-3 line-through" : "text-ink"}>{n}</span>
                <span className={cn("rounded-full bg-surface px-[10px] py-[4px] font-medium", i === 0 ? cn("text-ok", insetSm) : cn("text-accent", raisedSm))}>{i === 0 ? "Done" : "Taken"}</span>
              </div>
            ))}
          </div>
          <div className={cn("mt-[12px] flex items-center gap-[10px] rounded-[20px] bg-surface p-[12px]", raisedSm)}>
            <span className={cn("flex size-[34px] items-center justify-center rounded-[11px] bg-surface text-accent", insetSm)}>
              <Camera className="size-[16px]" />
            </span>
            <div className="text-[12.5px]">
              <div className="font-semibold text-[#0d2b27]">Monthly photos due</div>
              <div className="text-ink-3">5 guided views</div>
            </div>
          </div>
          <div className="mt-[16px] grid grid-cols-4 gap-[6px]">
            {["Home", "Doses", "Photos", "Progress"].map((t, i) => (
              <div key={t} className={cn("rounded-[12px] py-[7px] text-center text-[10.5px]", i === 0 ? cn("font-medium text-accent", insetSm) : "text-ink-3")}>{t}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
