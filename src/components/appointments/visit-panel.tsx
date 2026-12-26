"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { X } from "lucide-react";
import { answerRequest, bookAppointment, rescheduleAppointment, setAppointmentStatus, startCare, whoHasNumber } from "@/app/actions/appointments";
import { softBtn, softDanger, softPrimary, softQuiet } from "@/components/ui/soft";
import { DURATIONS, PARTS, awayAllDay, clockLabel, freeTimes, isFree, toMinutes, toTime, type Busy, type Clock } from "@/lib/slots";
import { addDays, cn, isoDay } from "@/lib/utils";

export type VisitInfo = {
  id: number;
  name: string;
  phone: string;
  status: "requested" | "booked" | "arrived" | "enrolled" | "cancelled" | "no_show";
  statusLabel: string;
  date: string;
  start: number;
  minutes: number;
  clinicId: number;
  /** Only when several clinics are in view. */
  clinic?: string;
  doctorId?: number;
  doctor: string;
  concern: string;
  notes?: string;
  closedNote?: string;
  person?: string;
  city?: string;
  patientId?: number;
  /** Chosen by the patient in the app. */
  online: boolean;
  /** The patient cancelled it in the app. */
  byPatient: boolean;
  /** The accepted time they want to move away from. */
  movedFrom?: string;
  /** The signed form is not recorded yet. */
  needsConsent: boolean;
  /** A video call, and what it is called. */
  video: boolean;
  first: boolean;
  kind: string;
  /** Where the doctor opens the call. */
  callHref?: string;
};

type Plan = { clinics: { id: number; name: string }[]; doctors: { id: number; name: string; clinicIds: number[] }[]; busy: Busy[]; now: Clock; day: string; back: string; canEnrol: boolean; ownDoctorId?: number };
type View = { kind: "book"; doctorId?: number; start?: number } | { kind: "visit" | "move" | "cancel" | "decline"; id: number };

const Ctx = createContext<(v: View) => void>(() => {});

/** A button anywhere on the page that opens the side panel. */
export function OpenPanel({ view, className, children, ...rest }: { view: View; className?: string; children: React.ReactNode; "aria-label"?: string }) {
  const open = useContext(Ctx);
  return <button type="button" className={className} onClick={() => open(view)} {...rest}>{children}</button>;
}

function Submit({ className, children }: { className: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={className}>{children}</button>;
}

/** One-click status change: check in, undo, did not come, cancel. */
export function StatusForm({ id, back, status, label, className, onSend, children }: { id: number; back: string; status: VisitInfo["status"]; label: string; className: string; onSend?: () => void; children?: React.ReactNode }) {
  return (
    <form action={async (fd) => { onSend?.(); await setAppointmentStatus(fd); }} className="contents">
      <input type="hidden" name="appointmentId" value={id} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="status" value={status} />
      {children}
      <Submit className={className}>{label}</Submit>
    </form>
  );
}

/** Yes or no to a visit asked for online. */
export function AnswerForm({ id, back, answer, label, className, onSend, children }: { id: number; back: string; answer: "accept" | "decline"; label: string; className: string; onSend?: () => void; children?: React.ReactNode }) {
  return (
    <form action={async (fd) => { onSend?.(); await answerRequest(fd); }} className="contents">
      <input type="hidden" name="appointmentId" value={id} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="answer" value={answer} />
      {children}
      <Submit className={className}>{label}</Submit>
    </form>
  );
}

/** Holds the one side panel of the page: book, visit details, move, cancel. */
export function VisitPanels({ visits, plan, children }: { visits: VisitInfo[]; plan: Plan; children: React.ReactNode }) {
  const [view, setView] = useState<View | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => setView(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (view && !d.open) d.showModal();
    if (!view && d.open) d.close();
    if (view) d.scrollTop = 0;
  }, [view]);

  // The dashboard's "New appointment" button lands here with #book.
  useEffect(() => {
    if (location.hash !== "#book") return;
    history.replaceState(history.state, "", location.pathname + location.search);
    setView({ kind: "book" });
  }, []);

  const visit = view && view.kind !== "book" ? visits.find((v) => v.id === view.id) : undefined;
  const title = !view ? "" : view.kind === "book" ? "Book a first visit" : !visit ? "Visit" : view.kind === "visit" ? visit.name : view.kind === "cancel" ? `Cancel the visit for ${visit.name}?` : view.kind === "decline" ? `Decline ${visit.name}?` : visit.status === "requested" ? `Another time for ${visit.name}` : `${visit.status === "booked" ? "Move" : "Rebook"} ${visit.name}`;

  return (
    <Ctx.Provider value={setView}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="panel-title"
        onClose={close}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="side-panel m-0 ml-auto h-dvh max-h-none w-[min(460px,100vw)] max-w-none overflow-y-auto bg-[#fff] p-0 text-[15px] text-[#0c291d] backdrop:bg-[#061811]/55"
      >
        {view && (
          <div className="flex min-h-full flex-col px-[16px] py-[20px] sm:px-[24px]">
            <header className="mb-[16px] flex items-start justify-between gap-[12px]">
              <h2 id="panel-title" className="text-[24px] font-bold leading-[1.2] tracking-[-0.035em]">{title}</h2>
              <button type="button" onClick={close} aria-label="Close" className="-mr-[10px] -mt-[8px] flex size-[44px] shrink-0 items-center justify-center rounded-[11px] hover:bg-[#f9ebca]"><X size={22} /></button>
            </header>
            {view.kind === "book" ? (
              <BookForm key={`${view.doctorId}-${view.start}`} plan={plan} start={view.start} doctorId={view.doctorId} onDone={close} />
            ) : !visit ? (
              <p className="text-[#2f5242]">This visit is no longer on this day.</p>
            ) : view.kind === "visit" ? (
              <Details v={visit} plan={plan} onClose={close} />
            ) : view.kind === "decline" ? (
              <div className="grid gap-[10px]">
                {visit.movedFrom && <p className="mb-[6px] text-[#2f5242]">They gave up {visit.movedFrom} to ask for this. If you decline, they have no visit. You can choose another time for them instead.</p>}
                <AnswerForm id={visit.id} back={plan.back} answer="decline" label="Decline" onSend={close} className={cn(softBtn, "h-[48px] bg-[#b42323] text-white hover:bg-[#8f1d1d]")}>
                  <TextField label="Message to the patient (optional)" name="note" maxLength={200} placeholder="The doctor is away that day" />
                </AnswerForm>
                <button type="button" onClick={() => setView({ kind: "move", id: visit.id })} className={cn(softQuiet, "h-[48px]")}>Choose another time instead</button>
              </div>
            ) : view.kind === "cancel" ? (
              <div className="grid gap-[10px]">
                <StatusForm id={visit.id} back={plan.back} status="cancelled" label="Cancel visit" onSend={close} className={cn(softBtn, "h-[48px] bg-[#b42323] text-white hover:bg-[#8f1d1d]")}>
                  <TextField label="Reason (optional)" name="note" maxLength={300} />
                </StatusForm>
                <button type="button" onClick={close} className={cn(softQuiet, "h-[48px]")}>Keep the visit</button>
              </div>
            ) : (
              <MoveForm key={visit.id} v={visit} plan={plan} onDone={close} />
            )}
          </div>
        )}
      </dialog>
    </Ctx.Provider>
  );
}

function Details({ v, plan, onClose }: { v: VisitInfo; plan: Plan; onClose: () => void }) {
  const open = useContext(Ctx);
  const past = v.date < plan.now.today || (v.date === plan.now.today && v.start < plan.now.minute);
  const facts: [string, string | undefined][] = [
    ["When", `${dayLabel(v.date, plan.now.today)}, ${clockLabel(v.start)}`],
    ["Wants to move from", v.movedFrom],
    ["Visit", v.kind],
    ["Length", `${v.minutes} minutes`],
    ["Clinic", v.clinic],
    ["Doctor", v.doctor],
    ["Problem", v.concern],
    ["Mobile", v.phone],
    ["Age and sex", v.person],
    ["City", v.city],
    ["Note", v.notes],
    ["Booked by", v.online ? "The patient, online" : undefined],
    ["Status", v.statusLabel],
    ["Reason", v.closedNote],
  ];
  const big = "h-[48px] w-full";
  const status = (s: VisitInfo["status"], label: string, cls: string) => <StatusForm id={v.id} back={plan.back} status={s} label={label} onSend={onClose} className={cn(cls, big)} />;
  return (
    <>
      <dl className="mb-[22px] grid grid-cols-[auto_1fr] gap-x-[20px] gap-y-[9px]">
        {facts.map(([k, x]) => x && (
          <div key={k} className="contents"><dt className="text-[#2f5242]">{k}</dt><dd className="min-w-0 break-words text-right font-semibold">{x}</dd></div>
        ))}
      </dl>
      <div className="grid gap-[10px]">
        {v.status === "requested" && (
          <>
            {!past && <AnswerForm id={v.id} back={plan.back} answer="accept" label="Accept" onSend={onClose} className={cn(softPrimary, big)} />}
            <button type="button" onClick={() => open({ kind: "move", id: v.id })} className={cn(past ? softPrimary : softQuiet, big)}>Choose another time</button>
            <button type="button" onClick={() => open({ kind: "decline", id: v.id })} className={cn(softDanger, big)}>Decline</button>
          </>
        )}
        {v.status === "booked" && (
          <>
            {v.video ? v.callHref && <Link href={v.callHref} className={cn(softPrimary, big)}>Open the video call</Link> : v.date <= plan.now.today && status("arrived", "Check in", softPrimary)}
            <button type="button" onClick={() => open({ kind: "move", id: v.id })} className={cn(softQuiet, big)}>Move</button>
            {past && status("no_show", "Did not come", softQuiet)}
          </>
        )}
        {v.status === "arrived" && (
          <>
            {v.video ? (
              v.callHref ? <Link href={v.callHref} className={cn(softPrimary, big)}>Open the video call</Link> : <p className="text-[14px] text-[#2f5242]">The doctor finishes this after the call.</p>
            ) : plan.canEnrol && v.patientId ? (
              <form action={async (fd) => { onClose(); await startCare(fd); }} className="grid gap-[12px]">
                <input type="hidden" name="appointmentId" value={v.id} />
                <input type="hidden" name="back" value={plan.back} />
                {v.needsConsent && (
                  <label className="flex cursor-pointer items-start gap-[10px] rounded-[11px] bg-[#fceecd] p-[13px]">
                    <input type="checkbox" name="consentClinical" required className="mt-[2px] size-[18px] shrink-0 accent-[#164734]" />
                    <span>The patient signed the consent form for their clinical record.</span>
                  </label>
                )}
                <Submit className={cn(softPrimary, big)}>Start care</Submit>
              </form>
            ) : plan.canEnrol ? <Link href={`/patients/new?appointment=${v.id}`} className={cn(softPrimary, big)}>Add as patient</Link> : <p className="text-[14px] text-[#2f5242]">A doctor or staff member adds them as a patient.</p>}
            {status("booked", v.video ? "Call did not happen yet" : "Undo check in", softQuiet)}
          </>
        )}
        {(v.status === "booked" || v.status === "arrived") && <button type="button" onClick={() => open({ kind: "cancel", id: v.id })} className={cn(softDanger, big)}>Cancel visit</button>}
        {v.patientId && <Link href={`/patients/${v.patientId}`} className={cn(v.status === "enrolled" ? softPrimary : softQuiet, big)}>Open record</Link>}
        {(v.status === "cancelled" || v.status === "no_show") && (
          <>
            <button type="button" onClick={() => open({ kind: "move", id: v.id })} className={cn(softPrimary, big)}>Rebook</button>
            {!v.byPatient && status("booked", "Undo", softQuiet)}
          </>
        )}
      </div>
    </>
  );
}

const label = "mb-[6px] block text-[14.5px] font-semibold";
const input = "h-[46px] w-full rounded-[11px] border border-[#b3b396] bg-[#fff] px-[13px] text-[15px] outline-none focus:border-accent focus:ring-1 focus:ring-accent";
const chip = "h-[42px] rounded-[11px] px-[13px] text-[14.5px] font-semibold";
const chipOf = (on: boolean, free = false) => cn(chip, on ? "bg-accent text-white" : free ? "bg-[#f9ebca] text-[#123b2b] hover:bg-[#e7dab6]" : "bg-[#fceecd] hover:bg-[#f0e3c0]");

function TextField({ label: text, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="mb-[16px] block"><span className={label}>{text}</span><input {...props} className={input} /></label>;
}

function dayLabel(date: string, today: string) {
  return date === today ? "Today" : new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
}

type When = { clinicId?: number; doctorId?: number; date: string; start: number | null; minutes: number; other: boolean };

/** Doctor, day and time. Shows the doctor's free times; "Another time" takes any minute of the day. */
function useWhen(plan: Plan, first: { clinicId?: number; doctorId?: number; date: string; start?: number; minutes?: number }, ignoreVisit?: number) {
  const doctorsAt = (clinicId?: number) => plan.doctors.filter((d) => clinicId && d.clinicIds.includes(clinicId));
  const ask = (w: Pick<When, "clinicId" | "doctorId" | "date" | "minutes">) => ({ busy: plan.busy, clinicId: w.clinicId, doctors: doctorsAt(w.clinicId).map((d) => d.id), doctorId: w.doctorId, date: w.date, minutes: w.minutes, ignoreVisit });
  const [w, setW] = useState<When>(() => {
    const clinicId = first.clinicId ?? (plan.clinics.length === 1 ? plan.clinics[0].id : undefined);
    const base = { clinicId, doctorId: first.doctorId && doctorsAt(clinicId).some((d) => d.id === first.doctorId) ? first.doctorId : undefined, date: first.date < plan.now.today ? plan.now.today : first.date, minutes: first.minutes ?? 30 };
    const start = first.start ?? null;
    const listed = start !== null && freeTimes(ask(base), plan.now).includes(start);
    const passed = start === null || first.date < plan.now.today || (first.date === plan.now.today && start < plan.now.minute);
    return { ...base, start: listed || !passed ? start : null, other: !listed && !passed };
  });
  const doctors = doctorsAt(w.clinicId);
  const times = freeTimes(ask(w), plan.now);
  const gone = (date: string) => awayAllDay({ ...ask(w), date });
  const set = (o: Partial<When>) => setW((old) => {
    const next = { ...old, ...o };
    if (next.doctorId && !doctorsAt(next.clinicId).some((d) => d.id === next.doctorId)) next.doctorId = undefined;
    if (!next.other && next.start !== null && !freeTimes(ask(next), plan.now).includes(next.start)) next.start = null;
    return next;
  });
  const inPart = (t: number, i: number) => t >= PARTS[i].from && t < PARTS[i].to;
  // Opens on the part of the chosen time, or else the first part with a free time.
  const [picked, setPart] = useState<number | null>(null);
  const firstFree = PARTS.findIndex((_, i) => (w.start !== null && !w.other ? inPart(w.start, i) : times.some((t) => inPart(t, i))));
  const part = picked ?? Math.max(0, firstFree);
  const shown = times.filter((t) => inPart(t, part));
  const days = Array.from({ length: 7 }, (_, i) => isoDay(addDays(plan.now.today, i)));
  const taken = w.other && w.start !== null && !isFree(ask(w), w.start);

  const fields = (
    <>
      {first.clinicId === undefined && plan.clinics.length > 1 && (
        <fieldset className="mb-[16px]">
          <legend className={label}>Clinic</legend>
          <div className="flex flex-wrap gap-[7px]">
            {plan.clinics.map((c) => <button key={c.id} type="button" aria-pressed={w.clinicId === c.id} onClick={() => set({ clinicId: c.id, doctorId: w.doctorId ?? plan.ownDoctorId })} className={chipOf(w.clinicId === c.id)}>{c.name}</button>)}
          </div>
        </fieldset>
      )}
      <fieldset className="mb-[16px]">
        <legend className={label}>Doctor</legend>
        <div className="flex flex-wrap gap-[7px]">
          {[{ id: undefined, name: "Any doctor" }, ...doctors].map((d) => (
            <button key={d.id ?? 0} type="button" aria-pressed={w.doctorId === d.id} onClick={() => set({ doctorId: d.id })} className={chipOf(w.doctorId === d.id)}>{d.name}</button>
          ))}
        </div>
      </fieldset>
      <fieldset className="mb-[16px]">
        <legend className={label}>Day</legend>
        <div className="flex flex-wrap gap-[7px]">
          {days.map((d) => <button key={d} type="button" aria-pressed={w.date === d} onClick={() => set({ date: d })} className={cn(chipOf(w.date === d), gone(d) && w.date !== d && "text-[#6b5a3a] line-through")}>{dayLabel(d, plan.now.today)}{gone(d) && <span className="sr-only"> (away)</span>}</button>)}
          <label className="flex items-center gap-[8px] text-[14px] text-[#2f5242]">
            Other day
            <input type="date" min={plan.now.today} max={isoDay(addDays(plan.now.today, 180))} value={w.date} onChange={(e) => e.target.value && set({ date: e.target.value })} className={cn(input, "h-[42px] w-[150px]", !days.includes(w.date) && "border-accent ring-1 ring-accent")} />
          </label>
        </div>
        {gone(w.date) && <p role="status" className="mt-[9px] rounded-[11px] bg-[#fdf0d8] px-[13px] py-[9px] text-[14.5px] text-[#7d4205]">{w.doctorId ? `${doctors.find((d) => d.id === w.doctorId)?.name} is away on this day.` : "No doctor is in on this day."} Choose another day{w.doctorId && doctors.length > 1 ? " or doctor" : ""}.</p>}
      </fieldset>
      <fieldset className="mb-[16px]">
        <legend className={label}>Time</legend>
        <div className="mb-[10px] grid grid-cols-4 rounded-[11px] bg-[#fceecd] p-[4px]">
          {PARTS.map((x, i) => (
            <button key={x.name} type="button" aria-pressed={!w.other && part === i} onClick={() => { setPart(i); if (w.other) set({ other: false }); }} className={cn("h-[38px] rounded-[8px] text-[14px] font-semibold", !w.other && part === i ? "bg-[#fff] text-accent shadow-[0_1px_4px_rgb(22_71_52/0.16)]" : "text-[#2f5242] hover:text-accent")}>{x.name}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-[7px]">
          {!w.other && shown.map((t) => <button key={t} type="button" aria-pressed={!w.other && w.start === t} onClick={() => set({ start: t, other: false })} className={chipOf(!w.other && w.start === t, true)}>{clockLabel(t)}</button>)}
          <button type="button" aria-pressed={w.other} onClick={() => set({ other: true })} className={chipOf(w.other)}>Another time</button>
        </div>
        {!w.other && shown.length === 0 && !gone(w.date) && <p className="mt-[8px] text-[14px] text-[#2f5242]">{!w.clinicId ? "Choose the clinic first." : <>No free time in the {PARTS[part].name.toLowerCase()}. Try another part of the day.</>}</p>}
        {w.other && (
          <label className="mt-[10px] flex items-center gap-[10px] text-[14.5px]">
            Time
            <input type="time" step={300} value={w.start === null ? "" : toTime(w.start)} onChange={(e) => set({ start: e.target.value ? toMinutes(e.target.value) : null })} className={cn(input, "w-[150px]")} />
          </label>
        )}
        {taken && <p className="mt-[8px] text-[14px] font-medium text-[#8f4a06]">The doctor is away or already has something at this time.</p>}
      </fieldset>
      <fieldset className="mb-[16px]">
        <legend className={label}>Length in minutes</legend>
        <div className="flex flex-wrap gap-[7px]">
          {DURATIONS.map((m) => <button key={m} type="button" aria-pressed={w.minutes === m} onClick={() => set({ minutes: m })} className={chipOf(w.minutes === m)}>{m}</button>)}
        </div>
      </fieldset>
      <input type="hidden" name="clinicId" value={w.clinicId ?? ""} />
      <input type="hidden" name="date" value={w.date} />
      <input type="hidden" name="time" value={w.start === null ? "" : toTime(w.start)} />
      <input type="hidden" name="doctorId" value={w.doctorId ?? ""} />
      <input type="hidden" name="duration" value={w.minutes} />
    </>
  );
  const words = w.start === null || !w.clinicId ? null : `${dayLabel(w.date, plan.now.today).replace("Today", "today")}, ${clockLabel(w.start)}`;
  return { fields, words };
}

type Result = { error?: string; date?: string };

/** Sends the form without clearing it, so nothing typed is lost when the server says no. */
function useSend(action: (prev: Result, fd: FormData) => Promise<Result>, onDone: () => void) {
  const router = useRouter();
  const [state, send, pending] = useActionState(action, {});
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!state.date) return;
    done.current();
    router.push(`/appointments?date=${state.date}`);
  }, [state, router]);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => send(fd));
  };
  return { error: state.error, pending, onSubmit };
}

function SendRow({ error, pending, words, verb }: { error?: string; pending: boolean; words: string | null; verb: string }) {
  return (
    <div className="mt-auto pt-[4px]">
      {error && <p role="alert" className="mb-[10px] font-medium text-[#b42323]">{error}</p>}
      <button type="submit" disabled={pending || !words} className={cn(softPrimary, "h-[50px] w-full text-[16px]")}>{pending ? "Saving…" : words ? `${verb} ${words}` : "Choose a time"}</button>
    </div>
  );
}

function BookForm({ plan, start, doctorId, onDone }: { plan: Plan; start?: number; doctorId?: number; onDone: () => void }) {
  const when = useWhen(plan, { doctorId: doctorId ?? plan.ownDoctorId, date: plan.day, start });
  const { error, pending, onSubmit } = useSend(bookAppointment, onDone);
  const [known, setKnown] = useState<{ id: number; name: string } | null>(null);
  const asked = useRef("");
  const lookUp = async (value: string) => {
    const phone = value.replace(/\D/g, "").slice(-10);
    if (phone === asked.current) return;
    asked.current = phone;
    setKnown(null);
    if (phone.length < 10) return;
    const p = await whoHasNumber(phone).catch(() => null);
    if (asked.current === phone) setKnown(p);
  };
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col">
      <TextField label="Full name" name="name" required minLength={2} maxLength={80} autoComplete="off" autoFocus />
      <TextField label="Mobile number" name="phone" type="tel" required maxLength={16} autoComplete="off" onChange={(e) => void lookUp(e.target.value)} />
      <p aria-live="polite" className={cn("text-[14px] font-medium text-[#8f4a06]", known && "-mt-[8px] mb-[16px]")}>
        {known && <>This number already belongs to <Link href={`/patients/${known.id}`} className="underline">{known.name}</Link>.</>}
      </p>
      <TextField label="What is the problem?" name="concern" maxLength={300} placeholder="Hair fall for 6 months" />
      {when.fields}
      <details className="mb-[18px]">
        <summary className="cursor-pointer py-[8px] font-semibold text-accent">Add age, city or a note</summary>
        <div className="mt-[8px] grid grid-cols-2 gap-x-[12px]">
          <TextField label="Age" name="age" type="number" min={1} max={110} />
          <label className="mb-[16px] block">
            <span className={label}>Sex</span>
            <select name="sex" defaultValue="" className={input}>
              <option value="">Not given</option>
              <option value="M">Male</option>
              <option value="F">Female</option>
              <option value="O">Other</option>
            </select>
          </label>
        </div>
        <TextField label="City" name="city" maxLength={60} />
        <TextField label="Note for the clinic" name="notes" maxLength={500} />
      </details>
      <SendRow error={error} pending={pending} words={when.words} verb="Book" />
    </form>
  );
}

function MoveForm({ v, plan, onDone }: { v: VisitInfo; plan: Plan; onDone: () => void }) {
  const when = useWhen(plan, { clinicId: v.clinicId, doctorId: v.doctorId, date: v.date, start: v.start, minutes: v.minutes }, v.id);
  const { error, pending, onSubmit } = useSend(rescheduleAppointment, onDone);
  return (
    <form onSubmit={onSubmit} className="flex flex-1 flex-col">
      <input type="hidden" name="appointmentId" value={v.id} />
      {when.fields}
      <SendRow error={error} pending={pending} words={when.words} verb={v.status === "booked" ? "Move to" : v.status === "requested" ? "Accept for" : "Rebook for"} />
    </form>
  );
}
