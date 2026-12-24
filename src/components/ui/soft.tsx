import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn, initials, isoDay } from "@/lib/utils";

/** The white cards and buttons of the redesigned clinic pages. */

export const softBtn = "inline-flex h-[42px] items-center justify-center gap-[7px] whitespace-nowrap rounded-[11px] px-[15px] text-[14.5px] font-semibold disabled:opacity-50";
export const softPrimary = cn(softBtn, "bg-accent text-white hover:bg-accent-hover");
export const softQuiet = cn(softBtn, "border border-[#d2c8a8] text-accent hover:bg-[#f9ebca]");
export const softDanger = cn(softBtn, "border border-[#e6bcb9] text-[#b42323] hover:bg-[#fdeceb]");

export function Card({ delay = 0, className, children }: { delay?: number; className?: string; children: React.ReactNode }) {
  return <section style={{ animationDelay: `${delay}ms` }} className={cn("card-in min-w-0 overflow-hidden rounded-[18px] border border-[#eddfbc] bg-[#fff]", className)}>{children}</section>;
}

export function CardHead({ title, href, link, tag }: { title: string; href?: string; link?: string; tag?: string }) {
  return (
    <div className="flex items-center justify-between gap-[12px] px-[20px] pb-[12px] pt-[18px]">
      <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">{title}</h2>
      {href && <Link href={href} className="shrink-0 text-[14.5px] font-semibold text-accent hover:underline">{link}</Link>}
      {tag && <span className="shrink-0 rounded-full bg-[#faeccb] px-[10px] py-[3px] text-[13px] font-semibold text-[#2f5242]">{tag}</span>}
    </div>
  );
}

/** A redesigned page: heading, one line below it, buttons on the right. */
export function SoftPage({ title, text, actions, back, children }: { title: string; text?: React.ReactNode; actions?: React.ReactNode; back?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <div data-soft className="soft-pages space-y-[18px] text-[#0c291d]">
      <header className="card-in flex flex-wrap items-center justify-between gap-[16px]">
        <div className="min-w-0">
          {back && <Link href={back.href} className="mb-[8px] inline-flex min-h-[32px] items-center gap-[4px] text-[14.5px] font-semibold text-accent hover:underline"><ChevronLeft className="size-[18px]" aria-hidden />{back.label}</Link>}
          <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.04em] sm:text-[34px]">{title}</h1>
          {text && <p className="mt-[7px] text-[16px] text-[#2f5242]">{text}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-[10px]">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

/** Buttons that switch what a page shows, each with its number. */
export function SoftTabs({ label, current, items }: { label: string; current: string; items: { key: string; href: string; label: string; count?: number }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-[7px]">
      {items.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          scroll={false}
          aria-current={t.key === current ? "page" : undefined}
          className={cn("inline-flex h-[42px] items-center gap-[7px] whitespace-nowrap rounded-[11px] border px-[13px] text-[14.5px] font-semibold", t.key === current ? "border-accent bg-accent text-white" : "border-[#eddfbc] bg-[#fff] hover:bg-[#f9ebca]")}
        >
          {t.label} {t.count !== undefined && <span className="font-medium opacity-80">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** An empty list: what is missing and when it fills. */
export function SoftEmpty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-[20px] pb-[26px] pt-[6px]">
      <p className="text-[15px] font-semibold">{title}</p>
      {children && <p className="mt-[3px] text-[14px] text-[#2f5242]">{children}</p>}
    </div>
  );
}

export const softInput = "h-[46px] w-full rounded-[11px] border border-[#b3b396] bg-[#fff] px-[13px] text-[15px] font-normal outline-none focus:border-accent focus:ring-1 focus:ring-accent";

/** One labelled text box. */
export function SoftField({ label, hint, ...props }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-[14.5px] font-semibold">
      <span className="mb-[6px] block">{label}</span>
      <input {...props} className={softInput} />
      {hint && <span className="mt-[5px] block text-[14px] font-normal text-[#2f5242]">{hint}</span>}
    </label>
  );
}

export function Initials({ name, className }: { name: string; className?: string }) {
  return <span aria-hidden className={cn("flex size-[42px] shrink-0 items-center justify-center rounded-full bg-[#f9ebca] text-[14px] font-bold text-[#123b2b]", className)}>{initials(name.replace(/^dr\.?\s+/i, ""))}</span>;
}

/** One line of a list by date: the day on the left, who and what, then the buttons. */
export function DateRow({ date, time, title, badges, detail, children }: { date: string; time?: string; title: React.ReactNode; badges?: React.ReactNode; detail: React.ReactNode; children?: React.ReactNode }) {
  const d = new Date(`${date}T00:00:00`);
  const today = date === isoDay();
  return (
    <li className="flex flex-wrap items-center gap-x-[16px] gap-y-[12px] border-t border-[#eddfbc] px-[15px] py-[14px] first:border-t-0 sm:px-[20px]">
      <div className={cn("flex size-[58px] shrink-0 flex-col items-center justify-center rounded-[13px] leading-[1.15]", today ? "bg-accent text-white" : "bg-[#f9ebca] text-[#123b2b]")}>
        <b className="text-[21px] tracking-[-0.03em] tnum">{d.getDate()}</b>
        <span className="text-[14px] font-semibold">{d.toLocaleDateString("en-IN", { month: "short" }).slice(0, 3)}</span>
      </div>
      <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
        <p className="flex flex-wrap items-center gap-x-[9px] gap-y-[4px] text-[15.5px] font-semibold">{title}{badges}</p>
        <p className="mt-[2px] text-[14px] text-[#2f5242]">{[today && "Today", time].filter(Boolean).join(", ")}{(today || time) && ". "}{detail}</p>
      </div>
      {children && <div className="max-sm:w-full max-sm:empty:hidden max-sm:[&>div]:justify-start">{children}</div>}
    </li>
  );
}
