import { CalendarCheck, Camera, CircleAlert, Frown, Phone, Smile, type LucideIcon } from "lucide-react";
import type { JourneyDay } from "@/lib/followups";
import { cn, fmtDay } from "@/lib/utils";

type Kind = JourneyDay["events"][number]["kind"];

export const EVENT: Record<Kind, { icon: LucideIcon; label: string; bad?: boolean }> = {
  missed: { icon: CircleAlert, label: "Missed", bad: true },
  worse: { icon: Frown, label: "Feels worse", bad: true },
  call: { icon: Phone, label: "Call or answer" },
  visit: { icon: CalendarCheck, label: "Visit" },
  photo: { icon: Camera, label: "Photos" },
  check: { icon: Smile, label: "Weekly check" },
};
/** Only one sign fits above a day: the most important one. */
const ORDER = Object.keys(EVENT) as Kind[];

const MARK = {
  all: "h-full bg-[#1f7a55]",
  some: "h-1/2 bg-[#7dbb9a]",
  none: "h-[4px] bg-[#d9807b]",
  off: "h-[3px] bg-[#e6dab6]",
};

/** Three or more days in a row without a dose. Days that had none to take do not break the row. */
function quietRuns(days: JourneyDay[]) {
  const runs: { from: number; to: number; n: number }[] = [];
  let run: { from: number; to: number; n: number } | undefined;
  days.slice(0, -1).forEach((d, i) => {
    if (d.mark === "none") run = run ? { from: run.from, to: i, n: run.n + 1 } : { from: i, to: i, n: 1 };
    else if (d.mark !== "off") {
      if (run) runs.push(run);
      run = undefined;
    }
  });
  if (run) runs.push(run);
  return runs.filter((r) => r.n >= 3);
}

type Sign = { kind: Kind; title: string };

/** The sign above each day. On the long line, signs closer than four days share one, or they would cover each other. */
function signsOf(days: JourneyDay[], room: number) {
  const out = new Map<number, Sign>();
  let at = -room;
  days.forEach((d, i) => {
    if (!d.events.length) return;
    const title = d.events.map((e) => `${fmtDay(d.date)}: ${e.text}`).join("\n");
    const kind = d.events.map((e) => e.kind).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
    const near = i - at < room ? out.get(at) : undefined;
    if (near) out.set(at, { kind: ORDER.indexOf(kind) < ORDER.indexOf(near.kind) ? kind : near.kind, title: `${near.title}\n${title}` });
    else out.set((at = i), { kind, title });
  });
  return out;
}

/** One patient's days on one line: doses as bars, a red gap where the patient went quiet, and signs for calls, photos and visits. */
export function JourneyLine({ days, usesApp }: { days: JourneyDay[]; usesApp: boolean }) {
  const last = days.length - 1;
  const runs = usesApp ? quietRuns(days) : [];
  const step = last / 4;
  const long = last > 40;
  const signs = signsOf(days, long ? 4 : 1);
  const said = [
    usesApp ? `Doses were ticked on ${days.filter((d) => d.mark === "all" || d.mark === "some").length} of ${days.filter((d) => d.mark !== "off").length} days.` : "The patient app is not set up.",
    ...runs.map((r) => `No doses from ${fmtDay(days[r.from].date)} to ${fmtDay(days[r.to].date)}.`),
    ...days.flatMap((d) => d.events.map((e) => `${fmtDay(d.date)}: ${e.text}.`)),
  ].join(" ");
  return (
    <div role="img" aria-label={said} className={cn("grid min-w-0 grid-rows-[20px_36px_auto] gap-y-[4px]", long ? "gap-x-px" : "gap-x-[2px] sm:gap-x-[3px]")} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
      {runs.map((r) => (
        <span key={r.from} className="quiet-gap row-start-2 flex items-center justify-center overflow-hidden rounded-[6px] bg-[#fde8e7]" style={{ gridColumn: `${r.from + 1} / ${r.to + 2}` }}>
          {(r.to - r.from + 1) / days.length > 0.12 && <span className="hidden whitespace-nowrap text-[13px] font-semibold text-[#a11d1d] sm:inline">{r.n} quiet days</span>}
        </span>
      ))}
      {days.map((d, i) => {
        const sign = signs.get(i);
        const { icon: Icon, bad } = sign ? EVENT[sign.kind] : { icon: undefined, bad: false };
        const today = i === last;
        return [
          sign && Icon && (
            <span key={`e${i}`} title={sign.title} className={cn("row-start-1 flex justify-self-center self-end", bad ? "text-[#b42323]" : "text-accent")} style={{ gridColumn: i + 1 }}>
              <Icon className="size-[12px] sm:size-[15px]" strokeWidth={2.2} />
            </span>
          ),
          <i key={i} title={`${fmtDay(d.date)}${today ? ", today" : ""}`} className={cn("dose-bar row-start-2 self-end rounded-[3px]", today && d.mark !== "all" ? "h-full border-[1.5px] border-dashed border-[#b9ae8b]" : MARK[d.mark])} style={{ gridColumn: i + 1, animationDelay: `${Math.min(i * 14, 420)}ms` }} />,
        ];
      })}
      {[0, 1, 2, 3].map((n) => (
        <span key={n} className="row-start-3 whitespace-nowrap text-[13px] leading-[16px] text-[#2f5242]" style={{ gridColumn: `${Math.round(n * step) + 1} / span ${Math.floor(step) - 1}` }}>{fmtDay(days[Math.round(n * step)].date)}</span>
      ))}
      <span className="row-start-3 text-right text-[13px] leading-[16px] text-[#2f5242]" style={{ gridColumn: `${days.length - Math.ceil(days.length / 8)} / -1` }}>Today</span>
    </div>
  );
}

export function JourneyKey() {
  const bar = "inline-block w-[9px] rounded-[3px]";
  return (
    <div className="flex flex-wrap gap-x-[15px] gap-y-[6px] text-[13px] leading-[18px] text-[#2f5242] [&>span]:inline-flex [&>span]:items-center [&>span]:gap-[6px]">
      <span><i className={cn(bar, "h-[14px] bg-[#1f7a55]")} />All doses</span>
      <span><i className={cn(bar, "h-[7px] bg-[#7dbb9a]")} />Some doses</span>
      <span><i className={cn(bar, "h-[14px] border border-[#e3a19c] bg-[#fde8e7]")} />Quiet days</span>
      {ORDER.map((k) => {
        const { icon: Icon, label, bad } = EVENT[k];
        return <span key={k} className={bad ? "text-[#a11d1d]" : undefined}><Icon size={14} strokeWidth={2.2} aria-hidden />{label}</span>;
      })}
    </div>
  );
}
