import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Building blocks for the patient app screens. */
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("card-in min-w-0 overflow-hidden rounded-[18px] border border-[#eddfbc] bg-[#fff] p-[18px]", className)}>{children}</section>;
}

export function CardTitle({ children, side }: { children: React.ReactNode; side?: React.ReactNode }) {
  return (
    <div className="mb-[12px] flex items-center justify-between gap-[12px]">
      <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">{children}</h2>
      {side && <span className="shrink-0 text-[14.5px] text-ink-3">{side}</span>}
    </div>
  );
}

export function ScreenTitle({ title, subtitle, back }: { title: string; subtitle?: string; back?: { href: string; label: string } }) {
  return (
    <div className="mb-[18px]">
      {back && (
        <Link href={back.href} className="-ml-[5px] mb-[6px] inline-flex min-h-[36px] items-center gap-[2px] pr-[8px] text-[15px] font-semibold text-accent hover:underline">
          <ChevronLeft size={19} aria-hidden /> {back.label}
        </Link>
      )}
      <h1 className="text-[27px] font-bold leading-[1.12] tracking-[-0.04em] lg:text-[34px]">{title}</h1>
      {subtitle && <p className="mt-[6px] max-w-[640px] text-[15px] leading-[1.45] text-ink-3">{subtitle}</p>}
    </div>
  );
}

/** One column on phones, two on computers. */
export function Columns({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-[14px] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start lg:gap-[18px]">{children}</div>;
}

export function Stack({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("grid min-w-0 gap-[14px] lg:gap-[18px]", className)}>{children}</div>;
}

/** A line inside a card: an icon, what it is, and one thing to press. */
export function Row({ icon, title, detail, children }: { icon?: React.ReactNode; title: string; detail?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <li className="flex items-center gap-[13px] px-[18px] py-[14px]">
      {icon && <span className="shrink-0 text-accent">{icon}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-[15.5px] font-semibold leading-[1.35]">{title}</p>
        {detail && <p className="text-[14px] leading-[1.45] text-ink-3">{detail}</p>}
      </div>
      {children}
    </li>
  );
}

export function RowLink({ href, title, detail, icon }: { href: string; title: string; detail?: string; icon?: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-[14px] px-[18px] py-[15px] hover:bg-[#fff4da] focus-visible:outline-offset-[-3px]">
      {icon && <span className="shrink-0 text-accent">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold">{title}</span>
        {detail && <span className="block text-[14px] text-ink-3">{detail}</span>}
      </span>
      <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
    </Link>
  );
}
