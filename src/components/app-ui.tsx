import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Building blocks for the patient app screens. */
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-[20px] border border-white/60 bg-surface p-[16px] shadow-[var(--shadow-card)]", className)}>{children}</section>;
}

export function ScreenTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-[14px]">
      <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{title}</h1>
      {subtitle && <p className="mt-[2px] text-[13.5px] leading-[20px] text-ink-3">{subtitle}</p>}
    </div>
  );
}

export function RowLink({ href, title, detail, icon }: { href: string; title: string; detail?: string; icon?: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-[12px] rounded-[14px] px-[16px] py-[14px] hover:shadow-[var(--shadow-inset-sm)]">
      {icon && <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent shadow-[var(--shadow-raised-sm)]">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-ink">{title}</span>
        {detail && <span className="block truncate text-[12.5px] text-ink-3">{detail}</span>}
      </span>
      <ChevronRight size={17} className="shrink-0 text-ink-3" />
    </Link>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-[8px] mt-[20px] text-[12px] font-semibold uppercase tracking-[0.06em] text-ink-3">{children}</h2>;
}
