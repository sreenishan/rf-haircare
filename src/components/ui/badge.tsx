import { cn } from "@/lib/utils";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/constants";

export type Tone = "neutral" | "info" | "warn" | "ok" | "done" | "critical" | "accent";

const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-inset-sm)]",
  info: "border-info-border bg-info-soft text-info",
  warn: "border-warn-border bg-warn-soft text-warn",
  ok: "border-ok-border bg-ok-soft text-ok",
  done: "border-done-border bg-done-soft text-done",
  critical: "border-critical-border bg-critical-soft text-critical",
  accent: "border-accent-border bg-accent-soft text-accent",
};

const DOT_CLASS: Record<Tone, string> = {
  neutral: "bg-ink-3",
  info: "bg-info",
  warn: "bg-warn",
  ok: "bg-ok",
  done: "bg-done",
  critical: "bg-critical",
  accent: "bg-accent",
};

export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className,
}: {
  tone?: Tone;
  dot?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[3px] text-[11.5px] font-medium leading-[16px]",
        TONE_CLASS[tone],
        className
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT_CLASS[tone])} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = (STATUS_TONE as Record<string, Tone>)[status] ?? "neutral";
  return (
    <Badge tone={tone} dot>
      {label ?? STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

/** A thin progress meter with its figure, for completion and adherence. */
export function Meter({ value, tone = "accent", label }: { value: number; tone?: "accent" | "ok" | "warn" | "critical"; label?: string }) {
  const bar = { accent: "bg-accent", ok: "bg-ok", warn: "bg-warn", critical: "bg-critical" }[tone];
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-[8px]" aria-label={label} role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-[8px] min-w-[60px] flex-1 overflow-hidden rounded-full bg-surface shadow-[var(--shadow-inset-sm)]">
        <div className={cn("h-full rounded-full", bar)} style={{ width: `${v}%` }} />
      </div>
      <span className="w-[36px] text-right text-[12px] tnum text-ink-2">{v}%</span>
    </div>
  );
}

export function toneFor(value: number, target: number): "ok" | "warn" | "critical" {
  if (value >= target) return "ok";
  if (value >= target * 0.75) return "warn";
  return "critical";
}
