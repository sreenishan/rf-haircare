import { Check } from "lucide-react";
import { logDose } from "@/app/actions/app";
import { cn } from "@/lib/utils";

export type DueDose = { itemName: string; time: string; dose: string; kind: string; logged: boolean };

/** Today's doses with one-tap logging. Tapping a logged dose undoes it. */
export function DoseList({ doses, back }: { doses: DueDose[]; back: "/app" | "/app/doses" }) {
  const now = new Date();
  const nowHM = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return (
    <ul className="divide-y divide-line">
      {doses.map((d) => {
        const late = !d.logged && d.time < nowHM;
        return (
          <li key={`${d.itemName}-${d.time}`} className="flex items-center gap-[12px] py-[12px]">
            <span className={cn("w-[46px] shrink-0 text-[13px] font-medium tnum", late ? "text-warn" : "text-ink-2")}>{d.time}</span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-[14px] font-medium", d.logged ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink")}>{d.itemName}</p>
              <p className="text-[12.5px] text-ink-3">{d.dose}{late ? " · due earlier today" : ""}</p>
            </div>
            <form action={logDose}>
              <input type="hidden" name="item" value={d.itemName} />
              <input type="hidden" name="time" value={d.time} />
              <input type="hidden" name="back" value={back} />
              {d.logged && <input type="hidden" name="undo" value="1" />}
              <button
                type="submit"
                aria-label={d.logged ? `Undo ${d.itemName} at ${d.time}` : `Log ${d.itemName} at ${d.time} as taken`}
                className={cn(
                  "flex h-[40px] min-w-[76px] items-center justify-center gap-[6px] rounded-full bg-surface px-[14px] text-[13px] font-medium",
                  // Waiting doses stand out to be pressed; logged ones stay pressed in.
                  d.logged
                    ? "text-ok shadow-[var(--shadow-inset-sm)]"
                    : "text-accent shadow-[var(--shadow-raised-sm)] hover:text-accent-hover active:shadow-[var(--shadow-inset-sm)]"
                )}
              >
                {d.logged ? <><Check size={15} /> Done</> : "Taken"}
              </button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}
