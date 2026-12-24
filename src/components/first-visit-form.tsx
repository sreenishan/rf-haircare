"use client";

import { startTransition, useActionState, useState } from "react";
import { saveFirstVisit } from "@/app/actions/visits";
import { Building2, Video } from "lucide-react";
import { Card } from "@/components/app-ui";
import { buttonVariants } from "@/components/ui/button";
import { PARTS, clockLabel, freeTimes, toTime, type Busy, type Clock } from "@/lib/slots";
import { addDays, cn, isoDay } from "@/lib/utils";

type Props = {
  doctors: { id: number; name: string; title: string }[];
  busy: Busy[];
  /** The clock with the notice time already added. */
  now: Clock;
  daysAhead: number;
  minutes: number;
  current?: { doctorId?: number; date: string };
  /** Whether they may still choose between the clinic and video. */
  chooseMode: boolean;
  online: boolean;
  /** A video call is written in the record, so the first one needs this consent. */
  needsConsent: boolean;
};

const title = "mb-[10px] text-[15px] font-semibold";
const choice = (on: boolean) => cn("min-h-[44px] rounded-[12px] px-[12px] text-[14px] font-medium", on ? "bg-accent text-white" : "bg-surface text-ink shadow-[var(--shadow-raised-sm)] hover:text-accent");

/** The patient picks a doctor, a day and a free time. The server checks the time again. */
export function FirstVisitForm({ doctors, busy, now, daysAhead, minutes, current, chooseMode, online: startOnline, needsConsent }: Props) {
  const [state, send, pending] = useActionState(saveFirstVisit, {});
  const [online, setOnline] = useState(startOnline);
  const [doctorId, setDoctor] = useState(current?.doctorId ?? (doctors.length === 1 ? doctors[0].id : undefined));
  const [date, setDate] = useState(current?.date ?? now.today);
  const [start, setStart] = useState<number | null>(null);
  const [picked, setPart] = useState<number | null>(null);

  const times = freeTimes({ busy, doctors: doctors.map((d) => d.id), doctorId, date, minutes }, now);
  const inPart = (t: number, i: number) => t >= PARTS[i].from && t < PARTS[i].to;
  const part = picked ?? Math.max(0, PARTS.findIndex((_, i) => times.some((t) => inPart(t, i))));
  const shown = times.filter((t) => inPart(t, part));
  // A time that is not free for the new doctor or day is no longer chosen.
  const chosen = start !== null && times.includes(start) ? start : null;

  const days = Array.from({ length: 7 }, (_, i) => isoDay(addDays(now.today, i)));
  const nameOf = (d: string, long = false) =>
    d === now.today ? (long ? "today" : "Today") : new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => send(fd));
      }}
      className="space-y-[12px]"
    >
      <input type="hidden" name="mode" value={online ? "online" : "in_clinic"} />
      {chooseMode && (
        <Card>
          <h2 className={title}>Where?</h2>
          <div className="grid grid-cols-2 gap-[8px]">
            {[{ on: false, name: "At the clinic", text: "The doctor looks at your scalp closely", icon: Building2 }, { on: true, name: "Video call", text: "From home, on your phone or computer", icon: Video }].map(({ on, name, text, icon: Icon }) => (
              <button key={name} type="button" aria-pressed={online === on} onClick={() => setOnline(on)} className={cn(choice(online === on), "flex flex-col items-start gap-[2px] py-[13px] text-left")}>
                <Icon size={24} strokeWidth={1.9} className="mb-[5px]" aria-hidden />
                <span className="text-[15.5px] font-semibold">{name}</span>
                <span className={cn("text-[14px] font-normal leading-[1.4]", online === on ? "text-white/85" : "text-ink-2")}>{text}</span>
              </button>
            ))}
          </div>
        </Card>
      )}
      {doctors.length > 1 && (
        <Card>
          <h2 className={title}>Doctor</h2>
          <div className="grid gap-[8px] sm:grid-cols-2">
            {[{ id: undefined, name: "Any doctor", title: "Gives you the most times" }, ...doctors].map((d) => {
              const on = doctorId === d.id;
              return (
                <button key={d.id ?? 0} type="button" aria-pressed={on} onClick={() => setDoctor(d.id)} className={cn(choice(on), "py-[9px] text-left")}>
                  <span className="block text-[14.5px] font-semibold">{d.name}</span>
                  {d.title && <span className={cn("block text-[12.5px] font-normal", on ? "text-white/85" : "text-ink-2")}>{d.title}</span>}
                </button>
              );
            })}
          </div>
        </Card>
      )}
      <Card>
        <h2 className={title}>Day</h2>
        <div className="grid grid-cols-3 gap-[8px] sm:grid-cols-4">
          {days.map((d) => <button key={d} type="button" aria-pressed={date === d} onClick={() => setDate(d)} className={cn(choice(date === d), "px-[4px]")}>{nameOf(d)}</button>)}
        </div>
        <label className="mt-[12px] flex items-center justify-between gap-[10px] text-[14px] text-ink-2">
          Another day
          <input type="date" min={now.today} max={isoDay(addDays(now.today, daysAhead))} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-[44px] rounded-[12px] border border-line-2 bg-white px-[12px] text-[15px] text-ink" />
        </label>
      </Card>
      <Card>
        <h2 className={title}>Time</h2>
        <div className="mb-[12px] grid grid-cols-4 rounded-[12px] bg-surface p-[4px] shadow-[var(--shadow-inset-sm)]">
          {PARTS.map((x, i) => <button key={x.name} type="button" aria-pressed={part === i} onClick={() => setPart(i)} className={cn("h-[40px] rounded-[9px] text-[13px] font-medium", part === i ? "bg-accent text-white" : "text-ink-2")}>{x.name}</button>)}
        </div>
        {shown.length === 0 ? (
          <p className="text-[14px] text-ink-2">{times.length ? `No free time in the ${PARTS[part].name.toLowerCase()}. Try another part of the day.` : "No free time on this day. Choose another day."}</p>
        ) : (
          <div className="grid grid-cols-3 gap-[8px] sm:grid-cols-4">
            {shown.map((t) => <button key={t} type="button" aria-pressed={chosen === t} onClick={() => setStart(t)} className={cn(choice(chosen === t), "px-[4px] tnum")}>{clockLabel(t)}</button>)}
          </div>
        )}
      </Card>
      {!current && (
        <Card>
          <label>
            <span className={cn(title, "block")}>What is the problem? <span className="font-normal text-ink-2">(optional)</span></span>
            <textarea name="concern" rows={2} maxLength={300} placeholder="Hair fall for 6 months" className="block w-full rounded-[12px] border border-line-2 bg-white px-[12px] py-[10px] text-[15px] text-ink" />
          </label>
        </Card>
      )}
      {online && needsConsent && (
        <label className="flex cursor-pointer items-start gap-[11px] rounded-[18px] border border-[#eddfbc] bg-[#fff] p-[16px] text-[15px] leading-[1.5]">
          <input type="checkbox" name="consent" required className="mt-[3px] size-[19px] shrink-0 accent-[#164734]" />
          <span>I agree to talk to the doctor on video. My clinic may keep the doctor&rsquo;s notes and my photos in my record. The call itself is not recorded.</span>
        </label>
      )}
      <input type="hidden" name="doctorId" value={doctorId ?? ""} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={chosen === null ? "" : toTime(chosen)} />
      {state.error && <p role="alert" className="text-[14px] font-medium text-critical">{state.error}</p>}
      <button type="submit" disabled={pending || chosen === null} className={buttonVariants({ className: "h-[50px] w-full text-[15.5px]" })}>
        {pending ? "Saving…" : chosen === null ? "Choose a time" : `Ask for ${online ? "a video call " : ""}${nameOf(date, true)}, ${clockLabel(chosen)}`}
      </button>
    </form>
  );
}
