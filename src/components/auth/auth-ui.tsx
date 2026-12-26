import "@fontsource-variable/bodoni-moda/opsz.css";
import "@fontsource-variable/figtree";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AuthBackdrop } from "./auth-backdrop";
import { authControl } from "./styles";

/* ---------- Page layout: flowing 3D hair on the left, the form on the right ---------- */

export function AuthShell({ wide, children }: { wide?: boolean; children: React.ReactNode }) {
  return (
    <main className="auth relative isolate flex min-h-dvh flex-col overflow-hidden px-[20px] pb-[40px] pt-[20px] sm:px-[40px] lg:px-[60px] lg:pt-[32px]">
      <AuthBackdrop formWidth={wide ? 660 : 520} />
      <Link href="/" className="flex w-fit items-center gap-[14px] rounded-[10px]">
        <Image src="/brand/rf-logo.png" alt="" width={52} height={52} priority className="size-[44px] rounded-[9px] lg:size-[52px]" />
        <span className="brand-name">
          <span className="block text-[20px] font-bold leading-[1.15] tracking-[-0.03em]">RF Health</span>
          <span className="block text-[14.5px] font-medium text-accent">Hair &amp; Scalp</span>
        </span>
      </Link>
      <div className={cn("w-full pt-[9vh] lg:my-auto lg:ml-auto lg:pb-[28px] lg:pt-[68px] xl:mr-[2vw]", wide ? "max-w-[600px]" : "max-w-[460px]")}>{children}</div>
    </main>
  );
}

/* ---------- Form pieces ---------- */

export function AuthCard({ title, subtitle, children, className }: { title: string; subtitle?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("auth-in", className)}>
      <h1 className="text-balance text-[clamp(38px,4vw,60px)] font-bold leading-[1.05] tracking-[-0.045em]">{title}</h1>
      {subtitle && <p className="mt-[12px] max-w-[46ch] text-[17.5px] leading-[26px] text-ink-2">{subtitle}</p>}
      {children}
    </div>
  );
}

export function AuthLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-[8px] block text-[15.5px] font-semibold text-ink">
      {children}
    </label>
  );
}

export function AuthInput({ className, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(authControl, "px-[15px]", className)} />;
}

export function AuthButton({ children, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={cn(
        "flex h-[54px] w-full items-center justify-center gap-[8px] rounded-[14px] bg-accent text-[16.5px] font-semibold text-[#0b281c] hover:bg-accent-hover active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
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
    <div className="mt-[20px] rounded-[14px] border border-white/20 bg-white/[0.075] p-[16px] text-[14.5px] leading-[21px] text-ink-2">
      <p className="font-semibold text-ink">{title}</p>
      <div className="mt-[4px]">{children}</div>
    </div>
  );
}

export function TopLink({ href, children, icon: Icon }: { href: string; children: React.ReactNode; icon: LucideIcon }) {
  return (
    <Link
      href={href}
      className="absolute right-[20px] top-[20px] inline-flex h-[44px] items-center gap-[8px] rounded-[12px] border border-white/20 bg-[#071d16]/70 px-[14px] text-[14.5px] font-medium hover:text-accent sm:right-[40px] lg:right-[60px] lg:top-[36px]"
    >
      <Icon className="size-[16px] text-accent" aria-hidden />
      {children}
    </Link>
  );
}

export function Checkbox({ name, label, required }: { name: string; label: React.ReactNode; required?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-[10px] text-[15.5px] leading-[21px] text-ink-2">
      <input type="checkbox" name={name} required={required} className="mt-[1px] size-[18px] shrink-0 cursor-pointer rounded-[4px] accent-[#5df2a3]" />
      <span>{label}</span>
    </label>
  );
}

/** Links under a form: "New here? Create your account". */
export function AuthFoot({ children }: { children: React.ReactNode }) {
  return <div className="mt-[22px] space-y-[6px] text-[16px] text-ink-2 [&_a]:font-semibold [&_a]:text-accent hover:[&_a]:underline">{children}</div>;
}
