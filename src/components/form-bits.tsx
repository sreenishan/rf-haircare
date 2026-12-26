import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** The on-page validation message a server action sends back in ?error=. */
export function ErrorBanner({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-[16px] flex items-start gap-[10px] rounded-[10px] border border-critical-border bg-critical-soft px-[14px] py-[10px] text-[13px] text-critical">
      <AlertCircle size={16} className="mt-[2px] shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export function Notice({ tone = "info", children, className }: { tone?: "info" | "warn" | "ok" | "accent"; children: React.ReactNode; className?: string }) {
  const cls = {
    info: "border-l-info",
    warn: "border-l-warn",
    ok: "border-l-ok",
    accent: "border-l-accent",
  }[tone];
  return <div className={cn("rounded-[12px] border-l-[3px] bg-surface px-[14px] py-[10px] text-[13px] leading-[20px] text-ink shadow-[var(--shadow-inset-sm)]", cls, className)}>{children}</div>;
}

/** A row of checkboxes styled as selectable chips. */
export function CheckChips({ name, options, selected = [] }: { name: string; options: string[]; selected?: string[] }) {
  return (
    <div className="flex flex-wrap gap-[8px]">
      {options.map((o) => (
        <label key={o} className="inline-flex cursor-pointer items-center gap-[8px] rounded-[8px] border border-line-2 bg-white px-[10px] py-[7px] text-[13px] text-ink-2 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent">
          <input type="checkbox" name={name} value={o} defaultChecked={selected.includes(o)} className="h-[14px] w-[14px] accent-[#0f766e]" />
          {o}
        </label>
      ))}
    </div>
  );
}

/** Radio options styled as chips. */
export function RadioChips({ name, options, selected, required }: { name: string; options: { value: string; label: string }[]; selected?: string; required?: boolean }) {
  return (
    <div className="flex flex-wrap gap-[8px]">
      {options.map((o) => (
        <label key={o.value} className="inline-flex cursor-pointer items-center gap-[8px] rounded-[8px] border border-line-2 bg-white px-[10px] py-[7px] text-[13px] text-ink-2 has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent">
          <input type="radio" name={name} value={o.value} defaultChecked={selected === o.value} required={required} className="h-[14px] w-[14px] accent-[#0f766e]" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/** A dl/dt/dd row for read-only records. */
export function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-[2px] py-[8px] sm:grid-cols-[180px_1fr] sm:gap-[12px]">
      <dt className="text-[12.5px] text-ink-3">{label}</dt>
      <dd className="text-[13.5px] text-ink">{children}</dd>
    </div>
  );
}
