import Link from "next/link";
import type { DayEvent } from "@/lib/day";
import { cn } from "@/lib/utils";

const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, "0")}`;
const hour = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? "am" : "pm"}`;

/** A block is never narrower than this, so names stay readable; used to stop blocks overlapping. */
const MIN_BLOCK = 75;

/** Puts events that would overlap on separate rows of the same lane. */
function rowsOf(events: DayEvent[]) {
  const ends: number[] = [];
  const placed = events.map((e) => {
    let row = ends.findIndex((end) => end <= e.start!);
    if (row < 0) row = ends.length;
    ends[row] = e.start! + Math.max(e.minutes, MIN_BLOCK);
    return { e, row };
  });
  return { placed, rows: Math.max(1, ends.length) };
}

/** The whole day on one line on a computer; a plain list in time order on a phone. */
export function DayLine({ lanes, now }: { lanes: { label: string; events: DayEvent[] }[]; now: number }) {
  const timed = lanes.flatMap((l) => l.events).filter((e) => e.start !== null);
  const untimed = lanes.flatMap((l) => l.events).filter((e) => e.start === null);
  const from = Math.min(9, ...timed.map((e) => Math.floor(e.start! / 60)));
  const to = Math.min(24, Math.max(18, ...timed.map((e) => Math.ceil((e.start! + Math.max(e.minutes, MIN_BLOCK)) / 60))));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const left = (m: number) => ((m - from * 60) / ((to - from) * 60)) * 100;
  const showNow = now >= from * 60 && now <= to * 60;

  return (
    <>
      <div className="hidden overflow-x-auto px-[20px] pb-[20px] md:block">
        <div className="relative grid grid-cols-[116px_1fr]" style={{ minWidth: 116 + hours.length * 84 }}>
          <div aria-hidden className="col-start-2 flex pb-[8px] text-[13.5px] text-[#2f5242]">
            {/* The hour under the red time label is hidden, so the two never overlap. */}
            {hours.map((h) => <span key={h} className={cn("flex-1", showNow && now > h * 60 - 15 && now < h * 60 + 42 && "invisible")}>{hour(h)}</span>)}
          </div>
          {lanes.map((lane) => {
            const { placed, rows } = rowsOf(lane.events.filter((e) => e.start !== null));
            return (
              <div key={lane.label} className="contents">
                <div className="flex items-center border-t border-[#eddfbc] pr-[10px] text-[14.5px] font-semibold">{lane.label}</div>
                <div
                  className="relative border-t border-[#eddfbc]"
                  style={{ height: rows * 64 + 8, background: `repeating-linear-gradient(90deg,#eddfbc 0 1px,transparent 1px calc(100%/${hours.length}))` }}
                >
                  {placed.map(({ e, row }, i) => (
                    <Link
                      key={e.key}
                      href={e.href}
                      title={`${clock(e.start!)}, ${e.name}, ${e.detail}`}
                      style={{ left: `${left(e.start!)}%`, width: `${(e.minutes / ((to - from) * 60)) * 100}%`, top: row * 64 + 8, animationDelay: `${i * 70}ms` }}
                      className={cn("day-block absolute z-[2] h-[56px] min-w-[104px] overflow-hidden rounded-[11px] px-[11px] py-[7px] hover:-translate-y-[2px]", BLOCK[e.state])}
                    >
                      <span className="sr-only">{clock(e.start!)}, </span>
                      <span className="block truncate text-[14.5px] font-semibold leading-[20px]">{e.name}</span>
                      <span className="block truncate text-[13px] opacity-85">{NOTE[e.state] ?? e.detail}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          {showNow && (
            <div aria-hidden className="pointer-events-none absolute bottom-0 left-[116px] right-0 top-0">
              <div className="absolute bottom-0 top-[4px] z-[1] w-[2px] bg-[#b42323]" style={{ left: `${left(now)}%` }}>
                <span className="absolute left-1/2 top-[-4px] -translate-x-1/2 rounded-[7px] bg-[#b42323] px-[7px] py-px text-[13px] font-bold text-white">{clock(now)}</span>
              </div>
            </div>
          )}
        </div>
        {untimed.length > 0 && (
          <p className="mt-[14px] text-[14px] text-[#2f5242]">
            No time set:{" "}
            {untimed.map((e, i) => (
              <span key={e.key}>
                {i > 0 && ", "}
                <Link href={e.href} className="font-semibold text-accent hover:underline">{e.name}</Link> ({(NOTE[e.state] ?? e.detail).toLowerCase()})
              </span>
            ))}
          </p>
        )}
      </div>

      <ul className="space-y-[8px] px-[14px] pb-[14px] md:hidden">
        {[...untimed, ...timed.sort((a, b) => a.start! - b.start!)].map((e) => (
          <li key={e.key}>
            <Link href={e.href} className={cn("grid min-h-[58px] grid-cols-[52px_1fr] items-center gap-[8px] rounded-[11px] px-[14px] py-[9px]", BLOCK[e.state])}>
              <span className="text-[14.5px] font-semibold">{e.start === null ? "Any" : clock(e.start)}</span>
              <span className="min-w-0">
                <span className="block truncate text-[14.5px] font-semibold">{e.name}</span>
                <span className="block truncate text-[13px] opacity-85">{NOTE[e.state] ?? e.detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

const BLOCK: Record<DayEvent["state"], string> = {
  later: "bg-[#f9ebca] text-[#0c291d] shadow-[inset_3px_0_0_#164734]",
  here: "bg-[#164734] text-white",
  done: "bg-[#fbedcc] text-[#2f5242] shadow-[inset_3px_0_0_#b0b194]",
  missed: "bg-[#fdeceb] text-[#8f1d1d] shadow-[inset_3px_0_0_#b42323]",
};
const NOTE: Partial<Record<DayEvent["state"], string>> = { here: "Waiting now", done: "Finished", missed: "Did not come" };
