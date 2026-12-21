import Link from "next/link";
import { CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { bookAppointment, rescheduleAppointment, setAppointmentStatus } from "@/app/actions/appointments";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldGrid, Input, Select, Textarea } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ErrorBanner } from "@/components/form-bits";
import { popPanel } from "@/components/ui/popover";
import { addDays, cn, fmtDate, fmtTime, isoDay } from "@/lib/utils";
import type { Appointment, Patient, User } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Appointments" };

const STATUS: Record<Appointment["status"], { label: string; tone: Tone }> = {
  booked: { label: "Booked", tone: "info" },
  arrived: { label: "Checked in", tone: "accent" },
  enrolled: { label: "Enrolled", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  no_show: { label: "No-show", tone: "critical" },
};

const DURATIONS = [15, 20, 30, 45, 60];
const btn = "flex h-[30px] items-center whitespace-nowrap rounded-[10px] px-[12px] text-[12.5px] font-medium";
const raisedBtn = cn(btn, "bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink active:shadow-[var(--shadow-inset-sm)]");
const primaryBtn = cn(btn, "bg-accent text-white shadow-[var(--shadow-accent)] hover:bg-accent-hover");
const summaryCls = cn(raisedBtn, "cursor-pointer list-none");

/** First visits for new hair patients: book, check in, enrol. */
export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<{ date?: string; error?: string }> }) {
  const user = await requireUser();
  const { date, error } = await searchParams;
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T00:00:00`).getTime()) ? date : isoDay();
  const s = await db();
  const start = new Date(`${day}T00:00:00`);
  const end = addDays(start, 1);
  const list = s.appointments
    .filter((a) => { const t = new Date(a.scheduledAt); return t >= start && t < end; })
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const doctors = s.users.filter((u) => u.role === "doctor" && u.active);
  const byId = new Map(s.users.map((u) => [u.id, u]));
  const patientByPhone = new Map(s.patients.filter((p) => p.status !== "erased").map((p) => [p.phone, p]));
  const back = `/appointments?date=${day}`;
  const canEnrol = CAN.enrol.includes(user.role);
  const today = isoDay();
  const counts = (Object.keys(STATUS) as Appointment["status"][]).map((k) => ({ k, n: list.filter((a) => a.status === k).length })).filter((c) => c.n > 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(new Date(`${today}T00:00:00`), i);
    const e = addDays(d, 1);
    const n = s.appointments.filter((a) => (a.status === "booked" || a.status === "arrived") && new Date(a.scheduledAt) >= d && new Date(a.scheduledAt) < e).length;
    return { iso: isoDay(d), d, n };
  });
  const dayTitle = day === today ? `Today · ${fmtDate(start)}` : start.toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "short", year: "numeric" });

  return (
    <>
      <PageHeader
        title="Appointments"
        subtitle="First visits for new hair patients: book the visit, check them in on the day, and enrol them."
        actions={<a href="#book" className={buttonVariants({})}><CalendarPlus size={16} /> Book a first visit</a>}
      />
      <ErrorBanner message={error} />
      <div className="grid gap-[20px] min-[1500px]:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-[20px]">
          <Panel
            title={dayTitle}
            bodyClassName="p-0"
            actions={
              <div className="flex flex-wrap items-center gap-[8px]">
                <Link href={`/appointments?date=${isoDay(addDays(start, -1))}`} aria-label="Previous day" className={cn(raisedBtn, "w-[34px] justify-center px-0")}><ChevronLeft size={16} /></Link>
                {day !== today && <Link href="/appointments" className={raisedBtn}>Today</Link>}
                <Link href={`/appointments?date=${isoDay(addDays(start, 1))}`} aria-label="Next day" className={cn(raisedBtn, "w-[34px] justify-center px-0")}><ChevronRight size={16} /></Link>
                <form action="/appointments" className="flex items-center gap-[6px]">
                  <Input type="date" name="date" defaultValue={day} aria-label="Go to date" className="h-[32px] w-[150px] text-[12.5px]" />
                  <button type="submit" className={raisedBtn}>Go</button>
                </form>
              </div>
            }
          >
            {counts.length > 0 && (
              <div className="flex flex-wrap gap-[8px] border-b border-line/70 px-[20px] py-[12px]">
                {counts.map((c) => <Badge key={c.k} tone={STATUS[c.k].tone}>{STATUS[c.k].label} {c.n}</Badge>)}
              </div>
            )}
            {list.length === 0 ? (
              <EmptyState icon={<CalendarPlus />} title="No first visits on this day" message="Book one with the form, or pick another day." />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Time</TH>
                    <TH>Person</TH>
                    <TH>Concern</TH>
                    <TH>Doctor</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Action</TH>
                  </TR>
                </THead>
                <TBody>
                  {list.map((a) => (
                    <TR key={a.id}>
                      <TD className="whitespace-nowrap">
                        <span className="font-medium">{fmtTime(a.scheduledAt)}</span>
                        <span className="block text-[12px] text-ink-3">{a.durationMin} min</span>
                      </TD>
                      <TD>
                        <span className="font-medium text-ink">{a.name}</span>
                        <span className="block text-[12.5px] text-ink-3">
                          {a.phone}{a.age ? ` · ${a.age}` : ""}{a.sex ? ` / ${a.sex}` : ""}{a.city ? ` · ${a.city}` : ""}
                        </span>
                        <ExistingHint a={a} p={patientByPhone.get(a.phone)} />
                      </TD>
                      <TD className="min-w-[180px] whitespace-normal text-ink-2">{a.concern || "–"}{a.notes && <span className="block text-[12px] text-ink-3">Note: {a.notes}</span>}</TD>
                      <TD className="whitespace-nowrap text-ink-2">{a.doctorId ? byId.get(a.doctorId)?.name ?? "–" : "Any doctor"}</TD>
                      <TD>
                        <Badge tone={STATUS[a.status].tone} dot>{STATUS[a.status].label}</Badge>
                        {a.closedNote && <span className="block text-[12px] text-ink-3">{a.closedNote}</span>}
                      </TD>
                      <TD className="text-right">
                        <Actions a={a} back={back} canEnrol={canEnrol} doctors={doctors} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Panel>
        </div>

        <div id="book" className="scroll-mt-[90px] space-y-[20px]">
          <Panel title="Book a first visit">
            {doctors.length === 0 && <p className="mb-[12px] text-[12.5px] text-ink-3">No doctor has signed up yet. You can still book; choose the doctor later.</p>}
            <form action={bookAppointment}>
              <input type="hidden" name="back" value={back} />
              <FieldGrid>
                <Field label="Full name" required span={12}><Input name="name" required minLength={2} maxLength={80} autoComplete="off" /></Field>
                <Field label="Mobile number" required span={7}><Input name="phone" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} required placeholder="10-digit number" /></Field>
                <Field label="Age" span={5}><Input name="age" type="number" min={1} max={110} /></Field>
                <Field label="Sex" span={5}>
                  <Select name="sex" defaultValue="">
                    <option value="">Not given</option>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </Select>
                </Field>
                <Field label="City" span={7}><Input name="city" maxLength={60} /></Field>
                <Field label="Concern" span={12}><Input name="concern" maxLength={300} placeholder="e.g. Hair fall for 6 months, thinning at the crown" /></Field>
                <Field label="Date" required span={7}><Input type="date" name="date" required defaultValue={day < today ? today : day} min={today} /></Field>
                <Field label="Time" required span={5}><Input type="time" name="time" required defaultValue="10:00" step={300} /></Field>
                <Field label="Doctor" span={7}>
                  <Select name="doctorId" defaultValue={user.role === "doctor" ? String(user.id) : ""}>
                    <option value="">Any doctor</option>
                    {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </Select>
                </Field>
                <Field label="Length" span={5}>
                  <Select name="duration" defaultValue="30">
                    {DURATIONS.map((m) => <option key={m} value={m}>{m} min</option>)}
                  </Select>
                </Field>
                <Field label="Note for the clinic" span={12}><Textarea name="notes" maxLength={500} rows={2} placeholder="Optional: referred by, language, prefers a woman doctor…" /></Field>
              </FieldGrid>
              <Button type="submit" className="mt-[18px] w-full">Book first visit</Button>
            </form>
          </Panel>

          <Panel title="Next 7 days" bodyClassName="p-[10px]">
            <ul className="space-y-[6px]">
              {week.map((w) => (
                <li key={w.iso}>
                  <Link
                    href={`/appointments?date=${w.iso}`}
                    aria-current={w.iso === day ? "date" : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-[12px] px-[12px] py-[9px] text-[13.5px]",
                      w.iso === day ? "font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "text-ink-2 hover:text-ink hover:shadow-[var(--shadow-raised-sm)]"
                    )}
                  >
                    <span>{w.iso === today ? "Today" : w.d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" })}</span>
                    <span className={cn("tnum", w.n ? "font-semibold text-ink" : "text-ink-3")}>{w.n ? `${w.n} visit${w.n === 1 ? "" : "s"}` : "–"}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

function ExistingHint({ a, p }: { a: Appointment; p?: Patient }) {
  if (!p || a.status === "enrolled") return null;
  return (
    <Link href={`/patients/${p.id}`} className="mt-[2px] block text-[12px] font-medium text-warn hover:underline">
      This number already belongs to {p.name} ({p.uhid})
    </Link>
  );
}

function StatusButton({ a, back, status, label, primary }: { a: Appointment; back: string; status: Appointment["status"]; label: string; primary?: boolean }) {
  return (
    <form action={setAppointmentStatus}>
      <input type="hidden" name="appointmentId" value={a.id} />
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={primary ? primaryBtn : raisedBtn}>{label}</button>
    </form>
  );
}

function MoveForm({ a, back, doctors, label }: { a: Appointment; back: string; doctors: User[]; label: string }) {
  const d = new Date(a.scheduledAt);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return (
    <details className="relative">
      <summary className={summaryCls}>{label}</summary>
      <form action={rescheduleAppointment} className={popPanel}>
        <p className="text-[13.5px] font-semibold text-ink">{label}: {a.name}</p>
        <input type="hidden" name="appointmentId" value={a.id} />
        <input type="hidden" name="back" value={back} />
        <div className="grid grid-cols-2 gap-[8px]">
          <Input type="date" name="date" required defaultValue={isoDay(d) < isoDay() ? isoDay() : isoDay(d)} min={isoDay()} aria-label="Date" />
          <Input type="time" name="time" required defaultValue={time} step={300} aria-label="Time" />
          <Select name="doctorId" defaultValue={a.doctorId ? String(a.doctorId) : ""} aria-label="Doctor">
            <option value="">Any doctor</option>
            {doctors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
          <Select name="duration" defaultValue={String(a.durationMin)} aria-label="Length">
            {DURATIONS.map((m) => <option key={m} value={m}>{m} min</option>)}
          </Select>
        </div>
        <button type="submit" className={cn(primaryBtn, "h-[34px] w-full justify-center")}>Save</button>
      </form>
    </details>
  );
}

function CancelForm({ a, back }: { a: Appointment; back: string }) {
  return (
    <details className="relative">
      <summary className={summaryCls}>Cancel</summary>
      <form action={setAppointmentStatus} className={popPanel}>
        <p className="text-[13.5px] font-semibold text-ink">Cancel the visit for {a.name}?</p>
        <input type="hidden" name="appointmentId" value={a.id} />
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="status" value="cancelled" />
        <Input name="note" maxLength={300} placeholder="Reason (optional)" aria-label="Reason" />
        <button type="submit" className="h-[34px] w-full rounded-[10px] bg-critical text-[13px] font-medium text-white shadow-[var(--shadow-danger)] hover:bg-[#9a1d1d]">Cancel visit</button>
      </form>
    </details>
  );
}

function Actions({ a, back, canEnrol, doctors }: { a: Appointment; back: string; canEnrol: boolean; doctors: User[] }) {
  const past = new Date(a.scheduledAt).getTime() < Date.now();
  return (
    <div className="flex flex-wrap justify-end gap-[6px]">
      {a.status === "booked" && (
        <>
          <StatusButton a={a} back={back} status="arrived" label="Check in" primary />
          <MoveForm a={a} back={back} doctors={doctors} label="Move" />
          {past && <StatusButton a={a} back={back} status="no_show" label="No-show" />}
          <CancelForm a={a} back={back} />
        </>
      )}
      {a.status === "arrived" && (
        <>
          {canEnrol ? (
            <Link href={`/patients/new?appointment=${a.id}`} className={primaryBtn}>Enrol</Link>
          ) : (
            <span className="self-center text-[12px] text-ink-3">A doctor or staff member enrols</span>
          )}
          <StatusButton a={a} back={back} status="booked" label="Undo check-in" />
          <CancelForm a={a} back={back} />
        </>
      )}
      {a.status === "enrolled" && a.patientId && (
        <Link href={`/patients/${a.patientId}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>Open record</Link>
      )}
      {(a.status === "cancelled" || a.status === "no_show") && (
        <>
          <MoveForm a={a} back={back} doctors={doctors} label="Rebook" />
          <StatusButton a={a} back={back} status="booked" label="Undo" />
        </>
      )}
    </div>
  );
}
