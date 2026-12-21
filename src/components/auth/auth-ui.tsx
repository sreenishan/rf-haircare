import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Camera,
  CalendarClock,
  ClipboardList,
  FileLock2,
  History,
  Package,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { authControl } from "./styles";

/* ---------- Page layout: brand panel on the left, form on the right ---------- */

export function AuthShell({ side, children }: { side: "signin" | "register"; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-surface lg:grid lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
      <section className="relative overflow-hidden bg-surface">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-[180px] left-[35%] h-[520px] w-[620px] rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.7),transparent)]"
        />
        <div className="relative flex h-full flex-col px-[20px] py-[22px] sm:px-[40px] lg:min-h-screen lg:px-[64px] lg:py-[52px]">
          {side === "signin" ? <SignInSide /> : <RegisterSide />}
        </div>
      </section>
      <section className="flex min-h-[70vh] flex-col px-[16px] py-[24px] sm:px-[32px] lg:min-h-screen lg:py-[28px]">{children}</section>
    </main>
  );
}

function Brand() {
  return (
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
        <div className="text-[26px] font-bold leading-none tracking-[-0.035em] text-[#0d2b27] lg:text-[32px]">RF Health</div>
        <div className="mt-[8px] text-[11.5px] font-semibold uppercase tracking-[0.16em] text-accent lg:text-[13px]">Hair &amp; Scalp · Patient Management</div>
      </div>
    </div>
  );
}

function MadeBy() {
  return (
    <div className="hidden lg:block">
      <p className="text-[17px] font-medium text-ink-2">Precision Care. Powered by Technology.</p>
      <div className="my-[16px] h-px w-[44px] bg-accent-border" />
      <div className="flex items-center gap-[10px] text-[14px] text-accent">
        <Image src="/brand/rf-logo.png" alt="" width={26} height={26} className="rounded-[5px]" />
        A product of RF Health
      </div>
    </div>
  );
}

function SignInSide() {
  const chips = [
    { k: "Patients", v: "One record" },
    { k: "Photos", v: "Guided capture" },
    { k: "Records", v: "Secure & private" },
  ];
  return (
    <>
      <Brand />
      <div className="my-[40px] hidden flex-1 flex-col items-center justify-center lg:flex">
        <svg viewBox="0 0 480 220" className="w-full max-w-[480px]" role="img" aria-label="Heartbeat line">
          {Array.from({ length: 7 }).map((_, row) =>
            Array.from({ length: 16 }).map((_, col) => (
              <circle key={`${row}-${col}`} cx={16 + col * 30} cy={14 + row * 32} r="1.3" fill="#cfdad8" />
            ))
          )}
          <polyline
            fill="none"
            stroke="#5aa597"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            points="0,140 96,140 112,62 130,212 144,100 158,140 336,140 350,76 364,196 378,108 392,140 480,140"
          />
          <circle cx="112" cy="62" r="7" fill="#5aa597" opacity="0.18" />
          <circle cx="112" cy="62" r="3.5" fill="#2f7f71" />
        </svg>
        <div className="mt-[18px] flex flex-wrap justify-center gap-[14px]">
          {chips.map((c) => (
            <div key={c.k} className="rounded-[14px] bg-surface px-[16px] py-[11px] shadow-[var(--shadow-raised-sm)]">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">{c.k}</div>
              <div className="mt-[2px] text-[16px] font-semibold text-[#0d2b27]">{c.v}</div>
            </div>
          ))}
        </div>
      </div>
      <MadeBy />
    </>
  );
}

const FEATURES: { icon: LucideIcon; label: string }[] = [
  { icon: Stethoscope, label: "Hair case sheet & grading" },
  { icon: Camera, label: "Guided standard photos" },
  { icon: ClipboardList, label: "Plans & prescriptions" },
  { icon: Package, label: "Packages & sessions" },
  { icon: CalendarClock, label: "Timed reviews" },
  { icon: Smartphone, label: "Patient app & reminders" },
];

const PROMISES: { icon: LucideIcon; k: string; v: string }[] = [
  { icon: UserCheck, k: "Personal logins", v: "One per person" },
  { icon: FileLock2, k: "Protected", v: "Hashed passwords" },
  { icon: History, k: "Audited", v: "Every change logged" },
];

function RegisterSide() {
  return (
    <>
      <Brand />
      <div className="hidden flex-1 flex-col justify-center py-[40px] lg:flex">
        <span className="inline-flex w-fit items-center gap-[6px] rounded-full bg-surface px-[14px] py-[6px] shadow-[var(--shadow-raised-sm)] text-[11px] font-semibold uppercase tracking-[0.1em] text-accent">
          <span className="size-[6px] rounded-full bg-accent" /> Clinic team access
        </span>
        <p className="mt-[18px] text-[36px] font-bold leading-[1.12] tracking-[-0.035em] text-[#0d2b27]">
          Better <span className="text-accent">hair care.</span>
          <br />
          Better follow-up.
        </p>
        <p className="mt-[14px] max-w-[520px] text-[15px] leading-[24px] text-ink-2">
          One place for every hair patient, from the first visit to visible results: case sheet, photos, treatment,
          packages, reviews and the patient app.
        </p>
        <div className="mt-[26px] grid max-w-[620px] grid-cols-2 gap-[10px] xl:grid-cols-3">
          {FEATURES.map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-[10px] rounded-[14px] bg-surface px-[12px] py-[11px] shadow-[var(--shadow-raised-sm)]">
              <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[10px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
                <Icon className="size-[16px]" aria-hidden />
              </span>
              <span className="text-[13px] font-medium leading-[17px] text-ink">{label}</span>
            </div>
          ))}
        </div>
        <div className="mt-[14px] grid max-w-[620px] grid-cols-3 gap-[10px]">
          {PROMISES.map(({ icon: Icon, k, v }) => (
            <div key={k} className="rounded-[14px] bg-surface px-[12px] py-[12px] text-center shadow-[var(--shadow-inset)]">
              <Icon className="mx-auto size-[18px] text-accent" aria-hidden />
              <div className="mt-[6px] text-[14px] font-semibold text-[#0d2b27]">{k}</div>
              <div className="text-[12px] text-ink-3">{v}</div>
            </div>
          ))}
        </div>
        <div className="mt-[22px] flex flex-wrap gap-x-[16px] gap-y-[6px] text-[12px] text-ink-3">
          <span className="inline-flex items-center gap-[5px]"><ShieldCheck className="size-[14px] text-accent" aria-hidden /> DPDP consent</span>
          <span className="inline-flex items-center gap-[5px]"><ShieldCheck className="size-[14px] text-accent" aria-hidden /> Role-based access</span>
          <span className="inline-flex items-center gap-[5px]"><ShieldCheck className="size-[14px] text-accent" aria-hidden /> Audit log</span>
        </div>
      </div>
      <MadeBy />
    </>
  );
}

/* ---------- Form pieces ---------- */

export function AuthCard({ title, subtitle, children, className }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[26px] border border-white/60 bg-surface p-[22px] shadow-[var(--shadow-card)] sm:p-[32px]", className)}>
      <h1 className="text-[26px] font-bold tracking-[-0.03em] text-[#0d2b27] sm:text-[30px]">{title}</h1>
      {subtitle && <p className="mt-[6px] text-[15px] leading-[22px] text-ink-2">{subtitle}</p>}
      {children}
    </div>
  );
}

export function AuthLabel({ htmlFor, children, required }: { htmlFor: string; children: React.ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-[8px] block text-[14.5px] font-semibold text-ink">
      {children}
      {required && <span className="ml-[2px] text-critical" aria-hidden>*</span>}
    </label>
  );
}

export function AuthInput({ icon: Icon, className, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }) {
  return (
    <div className="relative">
      {Icon && <Icon aria-hidden className="pointer-events-none absolute left-[16px] top-1/2 size-[17px] -translate-y-1/2 text-ink-3" />}
      <input {...p} className={cn(authControl, Icon ? "pl-[46px] pr-[14px]" : "px-[14px]", className)} />
    </div>
  );
}

export function AuthButton({ children, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={cn(
        "flex h-[50px] w-full items-center justify-center gap-[8px] rounded-[12px] bg-accent text-[16px] font-semibold text-white shadow-[var(--shadow-accent)] hover:bg-accent-hover active:shadow-[inset_2px_2px_6px_rgb(0_0_0/0.28)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        className
      )}
    >
      {children}
    </button>
  );
}

export function AuthError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-[18px] rounded-[10px] border border-critical-border bg-critical-soft px-[14px] py-[10px] text-[14px] leading-[20px] text-critical">
      {message}
    </p>
  );
}

export function AuthNotice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-[20px] rounded-[14px] bg-surface p-[16px] text-[14px] leading-[21px] text-ink-2 shadow-[var(--shadow-inset)]">
      <p className="font-semibold text-ink">{title}</p>
      <div className="mt-[4px]">{children}</div>
    </div>
  );
}

export function TopLink({ href, children, icon: Icon }: { href: string; children: React.ReactNode; icon: LucideIcon }) {
  return (
    <Link
      href={href}
      className="inline-flex h-[40px] w-fit items-center gap-[8px] rounded-[12px] bg-surface px-[16px] text-[14px] font-medium text-[#0d2b27] shadow-[var(--shadow-raised-sm)] hover:text-accent active:shadow-[var(--shadow-inset-sm)]"
    >
      <Icon className="size-[16px] text-accent" aria-hidden />
      {children}
    </Link>
  );
}

export function Checkbox({ name, label, required }: { name: string; label: React.ReactNode; required?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-[10px] text-[14.5px] leading-[20px] text-ink-2">
      <input type="checkbox" name={name} required={required} className="mt-[1px] size-[18px] shrink-0 cursor-pointer rounded-[4px] accent-[#0f766e]" />
      <span>{label}</span>
    </label>
  );
}
