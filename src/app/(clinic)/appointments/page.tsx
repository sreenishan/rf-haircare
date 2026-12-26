import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, Video } from "lucide-react";
import { db } from "@/lib/store";
import { markCancelSeen } from "@/app/actions/appointments";
import { requireUser } from "@/lib/auth";
import { clinicById, doctorsHere } from "@/lib/clinics";
import { can } from "@/lib/access";
import { busyTimes, dayEvents, type DayEvent } from "@/lib/day";
import { CANCELLED_BY_PATIENT, ONLINE, cancelAlerts, consentMissing, visitName, visitRequests } from "@/lib/first-visit";
import { DAY, awayOn } from "@/lib/leave";
import { clockLabel } from "@/lib/slots";
import { ErrorBanner } from "@/components/form-bits";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { AnswerForm, OpenPanel, StatusForm, VisitPanels, type VisitInfo } from "@/components/appointments/visit-panel";
import { Card, softPrimary, softQuiet } from "@/components/ui/soft";
import { addDays, cn, fmtDateTime, isoDay } from "@/lib/utils";
import type { Appointment, Patient } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Appointments" };

const STATUS: Record<Appointment["status"], string> = {
  requested: "Waiting for your answer",
  booked: "Booked",
  arrived: "Waiting now",
  enrolled: "Added as patient",
  cancelled: "Cancelled",
  no_show: "Did not come",
};

type Row = { e: DayEvent; a?: Appointment; owner?: Patient };

/** One day at the clinic: who is waiting, who is still to come, and who is done. */
export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ date?: string; error?: string }> }) {
  const user = await requireUser();
  const { date, error } = await searchParams;
  const s = await db();
  const clock = new Date();
  const now = { today: isoDay(clock), minute: clock.getHours() * 60 + clock.getMinutes() };
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T00:00:00`).getTime()) ? isoDay(new Date(`${date}T00:00:00`)) : now.today;
  const start = new Date(`${day}T00:00:00`);
  const back = `/appointments?date=${day}`;
  const canEnrol = can(user, "enrol");
  const doctors = doctorsHere(s).map((u) => ({ id: u.id, name: u.name, clinicIds: u.clinicIds ?? [] }));
  const nameOf = new Map(s.users.map((u) => [u.id, u.name]));
  const patientByPhone = new Map(s.patients.filter((p) => p.status !== "erased").map((p) => [p.phone, p]));
  const busy = busyTimes(s, now.today);

  const visits = new Map(s.appointments.filter((a) => isoDay(new Date(a.scheduledAt)) === day).map((a) => [`a${a.id}`, a]));
  const rows: Row[] = dayEvents(s, null, day, true).map((e) => {
    const a = visits.get(e.key);
    return { e, a, owner: a && !a.patientId && a.status !== "enrolled" ? patientByPhone.get(a.phone) : undefined };
  });
  const groups = [
    { title: "Waiting now", tone: "here", rows: rows.filter((r) => r.e.state === "here") },
    { title: day < now.today ? "Not marked yet" : "Still to come", tone: "later", rows: rows.filter((r) => r.e.state === "later" && r.a?.status !== "requested") },
    { title: "Not accepted yet", tone: "later", rows: rows.filter((r) => r.a?.status === "requested") },
    { title: "Finished", tone: "done", rows: rows.filter((r) => r.e.state === "done" || (r.e.state === "missed" && r.a?.status !== "cancelled")) },
    { title: "Cancelled", tone: "done", rows: rows.filter((r) => r.a?.status === "cancelled") },
  ].filter((g) => g.rows.length > 0);
  const waiting = rows.filter((r) => r.e.state === "here").length;
  const coming = rows.filter((r) => r.e.state === "later" && r.a?.status !== "requested").length;

  // Monday to Sunday around the chosen day.
  const monday = addDays(start, -((start.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    return { d, iso: isoDay(d), n: dayEvents(s, null, isoDay(d)).length };
  });

  const asked = visitRequests(s, user);
  const cancelled = cancelAlerts(s, user);
  // The side panel opens this day's visits, and every request whatever its day.
  const info: VisitInfo[] = [...new Set([...visits.values(), ...asked])].map((a) => {
    const at = new Date(a.scheduledAt);
    return {
      id: a.id,
      name: a.name,
      phone: a.phone,
      status: a.status,
      statusLabel: a.purpose === "video" && a.status === "enrolled" ? "Done" : STATUS[a.status],
      date: isoDay(at),
      start: at.getHours() * 60 + at.getMinutes(),
      minutes: a.durationMin,
      clinicId: a.clinicId,
      clinic: s.clinics.length > 1 ? clinicById(s, a.clinicId).name : undefined,
      doctorId: a.doctorId,
      doctor: a.doctorId ? nameOf.get(a.doctorId) ?? "–" : "Any doctor",
      concern: a.concern,
      notes: a.notes || undefined,
      closedNote: a.closedNote,
      person: [a.age, a.sex && { M: "Male", F: "Female", O: "Other" }[a.sex]].filter(Boolean).join(", ") || undefined,
      city: a.city || undefined,
      patientId: a.patientId,
      online: a.bookedBy === ONLINE,
      byPatient: a.closedNote === CANCELLED_BY_PATIENT,
      movedFrom: a.movedFrom && fmtDateTime(a.movedFrom),
      needsConsent: consentMissing(s, a),
      video: a.mode === "online",
      first: a.purpose === "first",
      kind: visitName(a),
      callHref: a.mode === "online" && user.role === "doctor" ? `/appointments/${a.id}/room` : undefined,
    };
  });

  // Who is away on this day: "on leave", "not in" or the hours.
  const away = s.clinics.flatMap((c) => doctorsHere(s, c.id).flatMap((d) => awayOn(s, d, day, c.id).slice(0, 1).map((p) => {
    const at = s.clinics.length > 1 ? ` at ${c.name}` : "";
    return p.start === 0 && p.end === DAY ? `${d.name} is ${p.why === "leave" ? "on leave" : `not in${at}`}` : `${d.name} is away from ${clockLabel(p.start)} to ${p.end === DAY ? "midnight" : clockLabel(p.end)}`;
  })));

  const dayName = start.toLocaleDateString("en-IN", { weekday: "long" });

  return (
    <VisitPanels visits={info} plan={{ clinics: s.clinics.map((c) => ({ id: c.id, name: c.name })), doctors, busy, now, day, back, canEnrol, ownDoctorId: user.role === "doctor" ? user.id : undefined }}>
      <div data-soft className="space-y-[18px] text-[#0c291d]">
        <LiveRefresh />
        <header className="flex flex-wrap items-center justify-between gap-[16px]">
          <div>
            <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.04em] sm:text-[34px]">Appointments</h1>
            <p className="mt-[7px] text-[16px] text-[#2f5242]">
              {dayName} {start.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: day.slice(0, 4) === now.today.slice(0, 4) ? undefined : "numeric" })}.{" "}
              {rows.length === 0 ? "No visits." : `${waiting ? `${waiting} waiting now, ` : ""}${coming} ${day < now.today ? "not marked yet" : "still to come"}.`}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-[10px] sm:w-auto">
            <form action="/appointments" className="flex flex-1 gap-[8px] sm:flex-none">
              <input key={day} type="date" name="date" defaultValue={day} aria-label="Go to a date" className="h-[42px] min-w-0 flex-1 rounded-[11px] border border-[#d2c8a8] bg-[#fff] px-[12px] text-[14.5px] sm:w-[150px]" />
              <button type="submit" className={cn(softQuiet, "bg-[#fff]")}>Go</button>
            </form>
            <OpenPanel view={{ kind: "book" }} className={cn(softPrimary, "w-full sm:w-auto")}><Plus className="size-[18px]" aria-hidden /> Book a visit</OpenPanel>
          </div>
        </header>
        <ErrorBanner message={error} />
        {away.length > 0 && <p className="rounded-[13px] bg-[#fdf0d8] px-[16px] py-[11px] text-[15px] text-[#7d4205]">{[...new Set(away)].join(". ")}.</p>}

        {asked.length > 0 && (
          <Card className="border-[#a1a88d]">
            <h2 className="bg-[#f9ebca] px-[14px] py-[12px] text-[16px] font-bold sm:px-[20px]">Waiting for your answer</h2>
            <ul aria-label="Online requests">
              {asked.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-[14px] gap-y-[10px] border-t border-[#eddfbc] px-[14px] py-[12px] first:border-t-0 sm:px-[20px]">
                  <OpenPanel view={{ kind: "visit", id: a.id }} className="min-w-0 flex-1 basis-full text-left hover:[&>span:first-child]:underline sm:basis-0">
                    <span className="block text-[15.5px] font-semibold">{a.name}</span>
                    <span className="block text-[14px] text-[#2f5242]">{a.mode === "online" && <b className="font-semibold text-accent">{visitName(a)}. </b>}{fmtDateTime(a.scheduledAt)}, {(a.doctorId && nameOf.get(a.doctorId)) || "any doctor"}{a.concern ? `. ${a.concern}` : ""}</span>
                    {a.movedFrom && <span className="block text-[14px] font-medium text-[#8f4a06]">Wants to move from {fmtDateTime(a.movedFrom)}</span>}
                    {new Date(a.scheduledAt) <= clock && <span className="block text-[14px] font-medium text-[#8f4a06]">This time has passed</span>}
                  </OpenPanel>
                  <OpenPanel view={{ kind: "decline", id: a.id }} aria-label={`Decline ${a.name}`} className={cn(softQuiet, "flex-1 sm:flex-none")}>Decline</OpenPanel>
                  {new Date(a.scheduledAt) <= clock ? (
                    <OpenPanel view={{ kind: "move", id: a.id }} aria-label={`Choose another time for ${a.name}`} className={cn(softPrimary, "flex-1 sm:flex-none")}>Another time</OpenPanel>
                  ) : (
                    <AnswerForm id={a.id} back={back} answer="accept" label="Accept" className={cn(softPrimary, "flex-1 sm:flex-none")} />
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
        {cancelled.length > 0 && (
          <Card className="border-[#e6bcb9]">
            <h2 className="bg-[#fdeceb] px-[14px] py-[12px] text-[16px] font-bold text-[#8f1d1d] sm:px-[20px]">Cancelled by the patient</h2>
            <ul aria-label="Patient cancellations">
              {cancelled.map((a) => (
                <li key={a.id} className="flex items-center gap-[14px] border-t border-[#eddfbc] px-[14px] py-[12px] first:border-t-0 sm:px-[20px]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[15.5px] font-semibold">{a.name}</p>
                    <p className="text-[14px] text-[#2f5242]">Was {fmtDateTime(a.scheduledAt)}, {(a.doctorId && nameOf.get(a.doctorId)) || "any doctor"}</p>
                  </div>
                  <form action={markCancelSeen}>
                    <input type="hidden" name="appointmentId" value={a.id} />
                    <input type="hidden" name="back" value={back} />
                    <button type="submit" aria-label={`Mark ${a.name} as seen`} className={softQuiet}>Mark as seen</button>
                  </form>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <nav aria-label="Choose a day" className="flex items-stretch gap-[6px] sm:gap-[8px]">
          <WeekLink to={addDays(start, -7)} label="Week before"><ChevronLeft size={20} /></WeekLink>
          <ul className="grid min-w-0 flex-1 grid-cols-7 gap-[4px] sm:gap-[8px]">
            {week.map((w) => {
              const on = w.iso === day;
              return (
                <li key={w.iso}>
                  <Link
                    href={`/appointments?date=${w.iso}`}
                    scroll={false}
                    aria-current={on ? "date" : undefined}
                    className={cn("block rounded-[14px] border py-[10px] text-center", on ? "border-accent bg-accent text-white" : "border-[#eddfbc] bg-[#fff] hover:bg-[#f9ebca]")}
                  >
                    <span className={cn("block whitespace-nowrap text-[12px] sm:text-[14px]", on ? "text-[#fef0cf]" : w.iso === now.today ? "font-semibold text-accent" : "text-[#2f5242]")}>{w.iso === now.today ? "Today" : w.d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                    <span className="block text-[20px] font-bold leading-[1.25] tracking-[-0.03em] sm:text-[22px]">{w.d.getDate()}</span>
                    <span className={cn("block text-[13px] sm:text-[14px]", on ? "text-[#fef0cf]" : "text-[#2f5242]")}>
                      {w.n || <span aria-label="No visits">–</span>}
                      {w.n > 0 && <span className="max-sm:sr-only"> {w.n === 1 ? "visit" : "visits"}</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <WeekLink to={addDays(start, 7)} label="Week after"><ChevronRight size={20} /></WeekLink>
        </nav>

        <Card>
          {groups.length === 0 ? (
            <div className="px-[20px] py-[34px] text-center">
              <h2 className="text-[18px] font-bold">Nobody is booked {day === now.today ? "today" : `on ${dayName}`}</h2>
              {day >= now.today && (
                <>
                  <p className="mb-[16px] mt-[6px] text-[#2f5242]">Pick a time and book the first visit.</p>
                  <OpenPanel view={{ kind: "book" }} className={softPrimary}>Book a visit</OpenPanel>
                </>
              )}
            </div>
          ) : (
            groups.map((g) => (
              <section key={g.title} className="border-t border-[#eddfbc] first:border-t-0">
                <h2 className="flex justify-between px-[14px] pb-[8px] pt-[16px] text-[15px] font-semibold sm:px-[20px]">{g.title}<span className="font-normal text-[#2f5242]">{g.rows.length}</span></h2>
                <ul>
                  {g.rows.map((r) => (
                    <VisitRow key={r.e.key} r={r} tone={g.tone} doctor={`${r.e.doctorId ? nameOf.get(r.e.doctorId) ?? "–" : "Any doctor"}${s.clinics.length > 1 ? `, ${clinicById(s, r.e.clinicId).name}` : ""}`} back={back} canEnrol={canEnrol} isToday={day === now.today} isDoctor={user.role === "doctor"} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </Card>
      </div>
    </VisitPanels>
  );
}

function WeekLink({ to, label, children }: { to: Date; label: string; children: React.ReactNode }) {
  return <Link href={`/appointments?date=${isoDay(to)}`} scroll={false} aria-label={label} className="flex w-[28px] shrink-0 items-center justify-center rounded-[12px] text-accent hover:bg-[#f2e4c2] sm:w-[44px]">{children}</Link>;
}

function VisitRow({ r: { e, a, owner }, tone, doctor, back, canEnrol, isToday, isDoctor }: { r: Row; tone: string; doctor: string; back: string; canEnrol: boolean; isToday: boolean; isDoctor: boolean }) {
  const name = cn("block text-[16px]", tone === "done" ? "font-medium text-[#2f5242]" : "font-semibold");
  const detail = a ? `${visitName(a)}${a.concern ? `: ${a.concern}` : ""}` : e.detail;
  return (
    <li className={cn("grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-x-[10px] gap-y-[2px] border-t border-[#eddfbc] px-[14px] py-[12px] first:border-t-0 sm:gap-x-[14px] sm:px-[20px] md:grid-cols-[78px_minmax(0,1.6fr)_minmax(0,1fr)_170px]", tone === "here" && "bg-[#f9ebca]")}>
      <span className={cn("self-start whitespace-nowrap pt-px text-[15px] tnum md:self-center md:pt-0", tone === "done" ? "text-[#2f5242]" : "font-semibold")}>{e.start === null ? "Any time" : clockLabel(e.start)}</span>
      <div className="min-w-0">
        {a ? (
          <OpenPanel view={{ kind: "visit", id: a.id }} className="block w-full text-left hover:[&>span:first-child]:underline">
            <span className={name}>{e.name}</span>
            <span className="block break-words text-[14px] text-[#2f5242]">{detail}</span>
            {a.bookedBy === ONLINE && <span className="block text-[14px] font-medium text-accent">Booked online</span>}
          </OpenPanel>
        ) : (
          <>
            <span className={name}>{e.name}</span>
            <span className="block text-[14px] text-[#2f5242]">{detail}</span>
          </>
        )}
        {owner && <Link href={`/patients/${owner.id}`} className="block text-[14px] font-medium text-[#8f4a06] hover:underline">This number already belongs to {owner.name}</Link>}
      </div>
      <span className="col-start-2 min-w-0 truncate text-[14px] text-[#2f5242] md:col-start-auto md:text-[15px]">{doctor}</span>
      <div className="col-start-3 row-span-2 row-start-1 flex justify-end md:col-start-auto md:row-span-1 md:row-start-auto">
        <RowAction e={e} a={a} back={back} canEnrol={canEnrol} isToday={isToday} isDoctor={isDoctor} />
      </div>
    </li>
  );
}

/** The one next step for this person. Everything else is in the side panel. */
function RowAction({ e, a, back, canEnrol, isToday, isDoctor }: { e: DayEvent; a?: Appointment; back: string; canEnrol: boolean; isToday: boolean; isDoctor: boolean }) {
  if (!a) return e.state === "missed" ? <Link href={e.href} className={softQuiet}>Missed</Link> : <Link href={e.href} aria-label={`Open ${e.name}, ${e.detail}`} className={softQuiet}>Open</Link>;
  if (a.mode === "online" && isDoctor && (a.status === "arrived" || (a.status === "booked" && isToday))) return <Link href={`/appointments/${a.id}/room`} aria-label={`Video call with ${a.name}`} className={softPrimary}><Video className="size-[18px]" aria-hidden /> Video call</Link>;
  if (a.mode === "online" && (a.status === "booked" || a.status === "arrived")) return <OpenPanel view={{ kind: "visit", id: a.id }} aria-label={`Open ${a.name}`} className={softQuiet}>Open</OpenPanel>;
  if (a.status === "booked") return isToday ? <StatusForm id={a.id} back={back} status="arrived" label="Check in" className={softPrimary} /> : <OpenPanel view={{ kind: "visit", id: a.id }} aria-label={`Open ${a.name}`} className={softQuiet}>Open</OpenPanel>;
  if (a.status === "arrived" && canEnrol && a.patientId) return <OpenPanel view={{ kind: "visit", id: a.id }} aria-label={`Start care for ${a.name}`} className={softPrimary}>Start care</OpenPanel>;
  if (a.status === "arrived" && canEnrol) return <Link href={`/patients/new?appointment=${a.id}`} className={softPrimary}>Add as patient</Link>;
  if (a.status === "enrolled" && a.patientId) return <Link href={`/patients/${a.patientId}`} className={softQuiet}>Open record</Link>;
  if (a.status === "cancelled" || a.status === "no_show") return <OpenPanel view={{ kind: "move", id: a.id }} aria-label={`Rebook ${a.name}`} className={softQuiet}>Rebook</OpenPanel>;
  return <OpenPanel view={{ kind: "visit", id: a.id }} aria-label={`Open ${a.name}`} className={softQuiet}>Open</OpenPanel>;
}
