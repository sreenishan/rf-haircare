"use client";

import { createContext, useContext, useOptimistic } from "react";
import { Check } from "lucide-react";
import { logDose } from "@/app/actions/app";
import { hmLabel } from "@/lib/slots";
import { cn } from "@/lib/utils";

export type DueDose = { itemName: string; time: string; dose: string; kind: string; logged: boolean };

type Tick = { itemName: string; time: string; logged: boolean };
type Board = { doses: DueDose[]; tick: (t: Tick) => void };

const DoseBoard = createContext<Board>({ doses: [], tick: () => {} });

/** Today's doses, shared by the ring and the list so both move at the moment of the tap. */
export function DoseProvider({ doses, children }: { doses: DueDose[]; children: React.ReactNode }) {
  const [now, tick] = useOptimistic(doses, (all, t: Tick) => all.map((d) => (d.itemName === t.itemName && d.time === t.time ? { ...d, logged: t.logged } : d)));
  return <DoseBoard value={{ doses: now, tick }}>{children}</DoseBoard>;
}

export function DoseCount() {
  const { doses } = useContext(DoseBoard);
  return <>{doses.filter((d) => d.logged).length} of {doses.length}</>;
}

/** The green ring that fills up as the doses of the day are taken. */
export function DoseRing({ className }: { className?: string }) {
  const { doses } = useContext(DoseBoard);
  const done = doses.filter((d) => d.logged).length;
  const all = done === doses.length;
  return (
    <div role="img" aria-label={`${done} of ${doses.length} doses taken today`} className={cn("relative", className)}>
      <svg viewBox="0 0 120 120" className="w-full -rotate-90" fill="none" strokeWidth="13" strokeLinecap="round" aria-hidden>
        <circle cx="60" cy="60" r="50" stroke="#fff" strokeOpacity="0.12" />
        <circle cx="60" cy="60" r="50" stroke="#5df2a3" pathLength="100" strokeDasharray="100" className="dose-ring" style={{ strokeDashoffset: 100 - (done / doses.length) * 100, opacity: done ? 1 : 0 }} />
      </svg>
      <div className="absolute inset-0 grid content-center justify-items-center">
        <strong className="text-[46px] font-bold leading-none tracking-[-0.05em] text-white">{all ? <Check key="all" className="dose-pop size-[56px]" aria-hidden /> : `${done} of ${doses.length}`}</strong>
        <span className="mt-[5px] text-[15px] text-[#b7d2ca]">{all ? "All done today" : "doses today"}</span>
      </div>
    </div>
  );
}

/** Today's doses with one big circle each. Tapping a ticked one takes the tick away again. */
export function DoseList({ back, nowHM, hadError }: { back: "/app" | "/app/doses"; nowHM: string; hadError?: boolean }) {
  const { doses, tick } = useContext(DoseBoard);
  return (
    <ul className="divide-y divide-[#dbe5e2]">
      {doses.map((d) => {
        const late = !d.logged && d.time < nowHM;
        return (
          <li key={`${d.itemName}-${d.time}`}>
            <form
              action={async (fd) => {
                tick({ itemName: d.itemName, time: d.time, logged: !d.logged });
                await logDose(fd);
              }}
            >
              <input type="hidden" name="item" value={d.itemName} />
              <input type="hidden" name="time" value={d.time} />
              <input type="hidden" name="back" value={back} />
              {hadError && <input type="hidden" name="clear" value="1" />}
              {d.logged && <input type="hidden" name="undo" value="1" />}
              <button
                type="submit"
                aria-pressed={d.logged}
                aria-label={`${d.itemName}, ${hmLabel(d.time)}, ${d.logged ? "taken" : late ? "not taken yet, due earlier today" : "not taken yet"}`}
                className="group flex w-full items-center gap-[13px] px-[18px] py-[13px] text-left hover:bg-[#f4f9f7] focus-visible:outline-offset-[-3px]"
              >
                <span className={cn("w-[66px] shrink-0 whitespace-nowrap text-[14.5px] font-semibold tnum", late ? "text-[#8f4a06]" : "text-ink-3")}>{hmLabel(d.time)}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-[16px] leading-[1.35]", d.logged ? "text-ink-3" : "font-semibold")}>{d.itemName}</span>
                  <span className="block text-[14px] leading-[1.45] text-ink-3">{d.logged ? "Taken. Tap again to undo." : late ? `${d.dose}. Due earlier today.` : d.dose}</span>
                </span>
                <span className={cn("grid size-[46px] shrink-0 place-items-center rounded-full border-[2.5px] transition-colors duration-200", d.logged ? "border-accent bg-accent text-white" : "border-[#9fb5ae] text-transparent group-hover:border-accent")}>
                  <Check key={String(d.logged)} size={25} className={cn(d.logged && "dose-pop")} aria-hidden />
                </span>
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
