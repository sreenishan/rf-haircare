import { completeSession, updateSession } from "@/app/actions/billing";
import { Input, Textarea } from "@/components/ui/field";
import { isoDay } from "@/lib/utils";
import type { TreatmentSession } from "@/lib/types";
import { popPanel } from "@/components/ui/popover";

/** Log, reschedule or mark a session missed. Expands in place; no script needed. */
export function SessionActions({ session, back, consentLabel }: { session: TreatmentSession; back: string; consentLabel: string }) {
  const d = new Date(session.scheduledAt);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return (
    <div className="flex flex-wrap justify-end gap-[6px]">
      {session.status === "scheduled" && (
        <details className="group relative">
          <summary className="flex h-[30px] cursor-pointer list-none items-center rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover">Log session</summary>
          <form action={completeSession} className={popPanel}>
            <input type="hidden" name="sessionId" value={session.id} />
            <input type="hidden" name="back" value={back} />
            <label className="flex items-start gap-[8px] text-[13px] text-ink">
              <input type="checkbox" name="consent" required className="mt-[3px] accent-[#0f766e]" />
              {consentLabel}
            </label>
            <Textarea name="notes" required minLength={5} placeholder="Volume, technique, areas treated, tolerance" aria-label="Session note" />
            <button type="submit" className="h-[32px] w-full rounded-[8px] bg-accent text-[13px] font-medium text-white hover:bg-accent-hover">Save session</button>
          </form>
        </details>
      )}
      {session.status !== "done" && (
        <details className="relative">
          <summary className="flex h-[30px] cursor-pointer list-none items-center rounded-[10px] px-[12px] text-[12.5px] bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink active:shadow-[var(--shadow-inset-sm)]">Reschedule</summary>
          <form action={updateSession} className={popPanel}>
            <input type="hidden" name="sessionId" value={session.id} />
            <input type="hidden" name="back" value={back} />
            <input type="hidden" name="op" value="reschedule" />
            <Input type="date" name="date" required defaultValue={isoDay(d)} aria-label="Date" />
            <Input type="time" name="time" required defaultValue={time} aria-label="Time" />
            <button type="submit" className="h-[32px] w-full rounded-[8px] bg-accent text-[13px] font-medium text-white hover:bg-accent-hover">Save new time</button>
          </form>
        </details>
      )}
      {session.status === "scheduled" && new Date(session.scheduledAt) < new Date() && (
        <form action={updateSession}>
          <input type="hidden" name="sessionId" value={session.id} />
          <input type="hidden" name="back" value={back} />
          <input type="hidden" name="op" value="missed" />
          <button type="submit" className="h-[30px] rounded-[8px] px-[10px] text-[12.5px] text-critical hover:bg-critical-soft">Missed</button>
        </form>
      )}
    </div>
  );
}
