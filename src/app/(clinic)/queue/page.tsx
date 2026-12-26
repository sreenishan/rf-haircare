import Link from "next/link";
import { Undo2 } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { clinicById, doctorsHere } from "@/lib/clinics";
import { can } from "@/lib/access";
import { queueToday, type QueuePerson } from "@/lib/queue";
import { clockLabel } from "@/lib/slots";
import { moveInQueue } from "@/app/actions/queue";
import { ErrorBanner } from "@/components/form-bits";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { WalkIn } from "@/components/queue/walk-in";
import { Card, SoftPage, SoftTabs, softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Live queue" };

/** After this many minutes the wait is shown as long, then as too long. */
const LONG = 20;
const TOO_LONG = 40;

/** 75 → "1 h 15 min" */
const span = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** The clinic right now: who is still to come, who waits and for how long, and who is with the doctor. */
export default async function QueuePage({ searchParams }: { searchParams: Promise<{ doctor?: string; error?: string }> }) {
  const user = await requireUser();
  const { doctor = "", error } = await searchParams;
  const s = await db();
  const now = new Date();
  const doctors = doctorsHere(s).map((d) => ({ id: d.id, name: d.name, clinicIds: d.clinicIds ?? [] }));
  const nameOf = new Map(s.users.map((u) => [u.id, u.name]));
  const all = queueToday(s, user, now);
  const chosen = user.role !== "doctor" && doctors.some((d) => String(d.id) === doctor) ? Number(doctor) : undefined;
  // People without a doctor yet can go to any of them.
  const people = chosen ? all.filter((p) => !p.doctorId || p.doctorId === chosen) : all;
  const at = (stage: QueuePerson["stage"]) => people.filter((p) => p.stage === stage);
  const [coming, waiting, inside, done] = [at("coming"), at("waiting"), at("with"), at("done")];
  const longest = Math.max(0, ...waiting.map((p) => p.waited ?? 0));
  const minute = now.getHours() * 60 + now.getMinutes();
  const card = (p: QueuePerson) => ({ p, doctor: `${p.doctorId ? nameOf.get(p.doctorId) ?? "–" : "Any doctor"}${s.clinics.length > 1 ? `, ${clinicById(s, p.clinicId).name}` : ""}`, showDoctor: (user.role !== "doctor" && !chosen) || s.clinics.length > 1, filter: chosen, canEnrol: can(user, "enrol") });

  return (
    <SoftPage
      title="Live queue"
      text={waiting.length ? `${waiting.length} waiting. The longest wait is ${span(longest)}.` : inside.length ? "Nobody is waiting." : "Nobody is at the clinic right now."}
      actions={<WalkIn clinics={s.clinics.map((c) => ({ id: c.id, name: c.name }))} doctors={doctors} doctorId={user.role === "doctor" ? user.id : chosen} />}
    >
      <LiveRefresh seconds={20} />
      <ErrorBanner message={error} />
      {user.role !== "doctor" && doctors.length > 1 && (
        <SoftTabs
          label="Doctor"
          current={chosen ? String(chosen) : "all"}
          items={[{ key: "all", href: "/queue", label: "All doctors" }, ...doctors.map((d) => ({ key: String(d.id), href: `/queue?doctor=${d.id}`, label: d.name, count: all.filter((p) => p.doctorId === d.id && p.stage === "waiting").length || undefined }))]}
        />
      )}

      <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)]">
        <Column title="Waiting" n={waiting.length} empty="Nobody is waiting" className="lg:order-2">
          {waiting.map((p, i) => <Person key={p.ref} {...card(p)} place={i + 1} />)}
        </Column>
        <Column title="With the doctor" n={inside.length} empty="No one is inside" dark className="lg:order-3">
          {inside.map((p) => <Person key={p.ref} {...card(p)} />)}
        </Column>
        <Column title="Still to come today" n={coming.length} empty="No more bookings today" className="lg:order-1">
          {coming.map((p) => <Person key={p.ref} {...card(p)} late={p.due !== null && p.due < minute - 10} />)}
        </Column>
      </div>

      {done.length > 0 && (
        <Card>
          <details>
            <summary className="cursor-pointer px-[20px] py-[16px] text-[16px] font-bold">Finished today <span className="ml-[4px] font-normal text-[#2f5242]">{done.length}</span></summary>
            <ul>
              {done.map((p) => (
                <li key={p.ref} className="flex flex-wrap items-baseline justify-between gap-x-[16px] border-t border-[#eddfbc] px-[20px] py-[11px] text-[15px]">
                  <span className="min-w-0"><PersonName p={p} /> <span className="text-[14px] text-[#2f5242]">{p.detail}</span></span>
                  <span className="text-[14px] text-[#2f5242]">{p.waited !== undefined ? `Waited ${span(p.waited)}` : p.arrivedAt ? `Came at ${fmtTime(p.arrivedAt)}` : "No arrival time"}</span>
                </li>
              ))}
            </ul>
          </details>
        </Card>
      )}
    </SoftPage>
  );
}

function Column({ title, n, empty, dark, className, children }: { title: string; n: number; empty: string; dark?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <Card className={className}>
      <h2 className={cn("flex items-center justify-between px-[18px] py-[13px] text-[16.5px] font-bold", dark ? "bg-[linear-gradient(120deg,#103829,#164734)] text-white" : "bg-[#f9ebca]")}>
        {title}<span className={cn("min-w-[28px] rounded-full px-[8px] py-[2px] text-center text-[14px]", dark ? "bg-[#5df2a3] text-[#0b281c]" : "bg-[#fff]")}>{n}</span>
      </h2>
      {n ? <ul>{children}</ul> : <p className="px-[18px] py-[22px] text-[15px] text-[#2f5242]">{empty}</p>}
    </Card>
  );
}

const PersonName = ({ p }: { p: QueuePerson }) => (p.patientId ? <Link href={`/patients/${p.patientId}`} className="font-semibold hover:underline">{p.name}</Link> : <span className="font-semibold">{p.name}</span>);

function Person({ p, doctor, showDoctor, filter, canEnrol, place, late }: { p: QueuePerson; doctor: string; showDoctor: boolean; filter?: number; canEnrol: boolean; place?: number; late?: boolean }) {
  const wait = p.waited ?? 0;
  const tone = wait >= TOO_LONG ? "too" : wait >= LONG ? "long" : "ok";
  const booked = p.walkIn ? "No booking" : p.due === null ? "Any time today" : `Booked ${clockLabel(p.due)}`;
  return (
    <li className="border-t border-[#eddfbc] px-[18px] py-[15px] first:border-t-0">
      <div className="flex items-start gap-[12px]">
        {place && <span aria-label={`Number ${place}`} className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-accent text-[15px] font-bold text-white">{place}</span>}
        <div className="min-w-0 flex-1">
          <p className="text-[16px] [overflow-wrap:anywhere]"><PersonName p={p} /></p>
          <p className="text-[14px] text-[#2f5242] [overflow-wrap:anywhere]">{p.detail}</p>
          <p className="text-[14px] text-[#2f5242]">{booked}{showDoctor && `, ${doctor}`}{late && <b className="font-semibold text-[#8f4a06]">. Late</b>}</p>
        </div>
        {p.stage === "waiting" && (
          <p className={cn("shrink-0 text-right leading-[1.15]", tone === "too" ? "text-[#a11d1d]" : tone === "long" ? "text-[#8f4a06]" : "text-[#123b2b]")}>
            <b className="block text-[21px] tracking-[-0.03em] tnum">{span(wait)}</b>
            <span className="text-[13.5px]">{tone === "too" ? "too long" : tone === "long" ? "long wait" : "waiting"}</span>
          </p>
        )}
        {p.stage === "with" && <p className="shrink-0 text-right leading-[1.15] text-[#123b2b]"><b className="block text-[21px] tracking-[-0.03em] tnum">{span(p.inside ?? 0)}</b><span className="text-[13.5px]">inside</span></p>}
      </div>
      {p.stage === "waiting" && (
        <div aria-hidden className="mt-[11px] h-[6px] overflow-hidden rounded-full bg-[#f4e6c4]">
          <div className={cn("h-full rounded-full", tone === "too" ? "bg-[#b42323]" : tone === "long" ? "bg-[#c97a12]" : "bg-accent")} style={{ width: `${Math.min(100, Math.max(3, (wait / 60) * 100))}%` }} />
        </div>
      )}
      <div className="mt-[12px] flex gap-[8px]">
        {p.stage === "coming" && <Step p={p} op="arrive" label="Arrived" filter={filter} className={cn(softQuiet, "flex-1")} />}
        {p.stage === "waiting" && <Step p={p} op="call" label="Call in" filter={filter} className={cn(softPrimary, "flex-1")} />}
        {p.stage === "with" && (!p.appointmentId ? (
          <Step p={p} op="finish" label="Finish" filter={filter} className={cn(softPrimary, "flex-1")} />
        ) : p.patientId || !canEnrol ? (
          <Link href="/appointments" className={cn(softPrimary, "flex-1")}>{canEnrol ? "Start care" : "Open the visit"}</Link>
        ) : (
          <Link href={`/patients/new?appointment=${p.appointmentId}`} className={cn(softPrimary, "flex-1")}>Add as patient</Link>
        ))}
        {p.stage !== "coming" && <Step p={p} op="back" label="One step back" icon filter={filter} className={cn(softQuiet, "w-[44px] px-0")} />}
      </div>
    </li>
  );
}

function Step({ p, op, label, icon, filter, className }: { p: QueuePerson; op: string; label: string; icon?: boolean; filter?: number; className: string }) {
  return (
    <form action={moveInQueue} className={icon ? undefined : "flex flex-1"}>
      <input type="hidden" name="ref" value={p.ref} />
      <input type="hidden" name="op" value={op} />
      {filter && <input type="hidden" name="doctor" value={filter} />}
      <button type="submit" aria-label={`${label}: ${p.name}`} title={icon ? label : undefined} className={className}>{icon ? <Undo2 className="size-[18px]" aria-hidden /> : label}</button>
    </form>
  );
}
