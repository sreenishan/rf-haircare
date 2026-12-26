import Link from "next/link";
import { ChevronLeft, ChevronRight, Trash2, TriangleAlert } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { doctorsHere, worksAt } from "@/lib/clinics";
import { DAY, awayOn, comingLeave, toMove } from "@/lib/leave";
import { dayEvents } from "@/lib/day";
import { clockLabel } from "@/lib/slots";
import { removeLeave, saveDaysOff } from "@/app/actions/leave";
import { MarkAway } from "@/components/leave/leave-form";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { Card, CardHead, SoftEmpty, SoftPage, SoftTabs, softDanger, softQuiet } from "@/components/ui/soft";
import { addDays, cn, fmtDate, fmtDay, isoDay } from "@/lib/utils";
import type { Clinic, DoctorLeave, Store, User } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Doctors' leave" };

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Monday first on screen; 0 is Sunday in the data. */
const dayNumber = (i: number) => (i + 1) % 7;

/** When each doctor is away. Every other time can be booked, day and night. */
export default async function LeavePage({ searchParams }: { searchParams: Promise<{ doctor?: string; month?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const s = await db();
  const today = isoDay();
  const doctors = can(user, "leave") ? doctorsHere(s) : doctorsHere(s).filter((d) => d.id === user.id);
  const doctor = doctors.find((d) => String(d.id) === sp.doctor) ?? doctors.find((d) => d.id === user.id) ?? doctors[0];
  if (!doctor) return <SoftPage title="Doctors' leave"><Card><SoftEmpty title="No doctor works at this clinic yet">The owner adds doctors under Users.</SoftEmpty></Card></SoftPage>;

  const clinics = s.clinics.filter((c) => worksAt(doctor, c.id));
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.month ?? "") ? sp.month! : today.slice(0, 7);
  const first = new Date(`${month}-01T00:00:00`);
  const other = (n: number) => `/leave?doctor=${doctor.id}&month=${isoDay(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7)}`;
  const start = addDays(first, -((first.getDay() + 6) % 7));
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const cells = Array.from({ length: Math.ceil((((first.getDay() + 6) % 7) + last.getDate()) / 7) * 7 }, (_, i) => addDays(start, i));
  const coming = comingLeave(s, doctor.id, today);
  const stranded = toMove(s, doctor.id, today);
  const mine = doctor.id === user.id;

  return (
    <SoftPage
      title="Doctors' leave"
      text="Visits can be booked at any time. Mark the days a doctor is away, and nobody can book them."
      actions={<MarkAway doctorId={doctor.id} name={mine ? "Your own days" : doctor.name} today={today} clinics={clinics.map((c) => ({ id: c.id, name: c.name }))} hasDaysOff={clinics.some((c) => doctor.weeklyOff?.[c.id]?.length)} />}
    >
      {doctors.length > 1 && <SoftTabs label="Doctor" current={String(doctor.id)} items={doctors.map((d) => ({ key: String(d.id), href: `/leave?doctor=${d.id}&month=${month}`, label: d.name }))} />}

      {stranded.length > 0 && (
        <Card className="border-[#e3b777]">
          <h2 className="flex items-center gap-[10px] bg-[#fdf0d8] px-[20px] py-[14px] text-[16.5px] font-bold text-[#7d4205]"><TriangleAlert className="size-[20px] shrink-0" aria-hidden />{stranded.length === 1 ? "1 visit is booked while the doctor is away" : `${stranded.length} visits are booked while the doctor is away`}</h2>
          <ul>
            {stranded.slice(0, 12).map((x) => (
              <li key={x.key} className="flex flex-wrap items-center justify-between gap-x-[14px] gap-y-[8px] border-t border-[#eddfbc] px-[20px] py-[11px] first:border-t-0">
                <span className="min-w-0"><b className="font-semibold">{x.name}</b><span className="block text-[14px] text-[#2f5242]">{fmtDate(x.date)}, {clockLabel(x.start)}. {x.what}</span></span>
                <Link href={x.href} className={softQuiet}>Move it</Link>
              </li>
            ))}
          </ul>
          {stranded.length > 12 && <p className="border-t border-[#eddfbc] px-[20px] py-[11px] text-[14px] text-[#2f5242]">And {stranded.length - 12} more.</p>}
        </Card>
      )}

      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card delay={60}>
          <div className="flex items-center justify-between gap-[10px] px-[14px] pb-[12px] pt-[16px] sm:px-[20px]">
            <h2 className="text-[19px] font-bold tracking-[-0.02em]">{first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
            <div className="flex gap-[7px]">
              <Link href={other(-1)} scroll={false} aria-label="Month before" className={cn(softQuiet, "w-[42px] px-0")}><ChevronLeft className="size-[20px]" aria-hidden /></Link>
              <Link href={other(1)} scroll={false} aria-label="Next month" className={cn(softQuiet, "w-[42px] px-0")}><ChevronRight className="size-[20px]" aria-hidden /></Link>
            </div>
          </div>
          <div className="px-[8px] pb-[8px] sm:px-[16px]">
            <table className="w-full table-fixed border-separate border-spacing-[3px] sm:border-spacing-[5px]">
              <caption className="sr-only">Days of {doctor.name}</caption>
              <thead><tr>{WEEK.map((w) => <th key={w} scope="col" className="pb-[4px] text-[14px] font-semibold text-[#2f5242]">{w}</th>)}</tr></thead>
              <tbody>
                {Array.from({ length: cells.length / 7 }, (_, r) => (
                  <tr key={r}>
                    {cells.slice(r * 7, r * 7 + 7).map((d) => <DayCell key={isoDay(d)} s={s} doctor={doctor} clinics={clinics} date={isoDay(d)} inMonth={d.getMonth() === first.getMonth()} today={today} />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-wrap gap-x-[18px] gap-y-[6px] border-t border-[#eddfbc] px-[20px] py-[12px] text-[14px] text-[#2f5242]">
            {([["in", "In"], ["leave", "Away"], ["part", "Part of the day"], ["off", "Usual day off"]] as const).map(([k, l]) => <li key={k} className="flex items-center gap-[7px]"><i aria-hidden className={cn("size-[15px] rounded-[4px]", TONE[k])} />{l}</li>)}
          </ul>
        </Card>

        <div className="grid min-w-0 gap-[18px]">
          <Card delay={100}>
            <CardHead title="Coming up" />
            {coming.length ? <ul>{coming.map((l) => <Line key={l.id} l={l} clinics={clinics} />)}</ul> : <SoftEmpty title="Nothing marked">Leave, part of a day or an extra day shows here.</SoftEmpty>}
          </Card>
          <Card delay={140}>
            <CardHead title="Usual days off" />
            <SendForm key={`${doctor.id}${JSON.stringify(doctor.weeklyOff)}`} action={saveDaysOff} hidden={{ doctorId: doctor.id }} submit="Save days off" tone="quiet" className="px-[20px] pb-[20px]">
              <p className="text-[15px] text-[#2f5242]">Every week. Tap the days {mine ? "you are" : `${doctor.name} is`} not in.</p>
              {clinics.map((c) => (
                <fieldset key={c.id}>
                  <legend className={cn("mb-[7px] text-[14.5px] font-semibold", clinics.length === 1 && "sr-only")}>{c.name}</legend>
                  <input type="hidden" name={`shown-${c.id}`} value="1" />
                  <div className="grid grid-cols-7 gap-[5px]">
                    {WEEK.map((w, i) => (
                      <label key={w} className="relative flex h-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-[#d2c8a8] text-[14px] font-semibold hover:bg-[#f9ebca] has-[:checked]:border-[#8f4a06] has-[:checked]:bg-[#8f4a06] has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
                        <input type="checkbox" name={`off-${c.id}`} value={dayNumber(i)} defaultChecked={doctor.weeklyOff?.[c.id]?.includes(dayNumber(i))} className="absolute inset-0 cursor-pointer opacity-0" />{w}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </SendForm>
          </Card>
        </div>
      </div>
    </SoftPage>
  );
}

const TONE = {
  in: "bg-[#eef5ea] text-[#123b2b]",
  leave: "bg-[#b4530a] text-white",
  part: "bg-[linear-gradient(135deg,#eef5ea_50%,#f3c48d_50%)] text-[#3d2203]",
  off: "bg-[#efe3c4] text-[#4c4630]",
};

function DayCell({ s, doctor, clinics, date, inMonth, today }: { s: Store; doctor: User; clinics: Clinic[]; date: string; inMonth: boolean; today: string }) {
  const at = clinics.map((c) => ({ c, parts: awayOn(s, doctor, date, c.id) }));
  const whole = (p: { start: number; end: number }) => p.start === 0 && p.end === DAY;
  const open = at.filter((x) => !x.parts.some(whole));
  const tone = !open.length ? (at.some((x) => x.parts.some((p) => whole(p) && p.why === "leave")) ? "leave" : "off") : open.some((x) => x.parts.length) ? "part" : "in";
  const visits = inMonth ? dayEvents(s, null, date).filter((e) => e.doctorId === doctor.id).length : 0;
  const word = tone === "leave" ? "Away" : tone === "off" ? "Off" : tone === "part" ? "Part" : "";
  // With several clinics the day says where the doctor is.
  const where = clinics.length > 1 && open.length && open.length < clinics.length ? open.map((x) => x.c.code).join(" ") : "";
  return (
    <td className={cn("h-[58px] rounded-[10px] px-[6px] py-[5px] align-top sm:h-[74px] sm:px-[9px] sm:py-[7px]", inMonth ? TONE[tone] : "bg-transparent", inMonth && date < today && "opacity-55", date === today && "outline-2 outline-accent")}>
      {inMonth && (
        <>
          <span className="block text-[15px] font-bold leading-[1.2] tnum">{Number(date.slice(8))}{date === today && <span className="sr-only"> (today)</span>}</span>
          {(where || word) && <span className="block text-[13px] font-semibold leading-[1.25]">{where || word}</span>}
          {visits > 0 && <span className="block text-[13px] leading-[1.25] max-sm:sr-only">{visits} {visits === 1 ? "visit" : "visits"}</span>}
        </>
      )}
    </td>
  );
}

function Line({ l, clinics }: { l: DoctorLeave; clinics: Clinic[] }) {
  const days = l.fromDate === l.toDate ? fmtDate(l.fromDate) : `${fmtDay(l.fromDate)} to ${fmtDate(l.toDate)}`;
  const hours = l.fromMin === undefined ? "Whole day" : `${clockLabel(l.fromMin)} to ${l.toMin === DAY ? "midnight" : clockLabel(l.toMin!)}`;
  const where = l.clinicId && clinics.length > 1 ? clinics.find((c) => c.id === l.clinicId)?.name : undefined;
  return (
    <li className="flex items-center justify-between gap-[12px] border-t border-[#eddfbc] px-[20px] py-[12px]">
      <span className="min-w-0">
        <b className="block font-semibold">{days}</b>
        <span className="block text-[14px] text-[#2f5242] [overflow-wrap:anywhere]">{l.kind === "extra" ? "Extra day in" : "Away"}. {l.fromDate === l.toDate ? hours : "Whole days"}{where && `, ${where}`}{l.note && `. ${l.note}`}</span>
      </span>
      <SidePanel title="Remove this?" note={`${l.kind === "extra" ? "Extra day" : "Leave"}: ${days}.`} label={`Remove ${days}`} className={cn(softDanger, "w-[44px] shrink-0 px-0")} button={<Trash2 className="size-[18px]" aria-hidden />}>
        <p className="mb-[18px]">{l.kind === "extra" ? "The day becomes a usual day off again." : "The time can be booked again at once."}</p>
        <SendForm action={removeLeave} hidden={{ leaveId: l.id }} submit="Remove" tone="danger" />
      </SidePanel>
    </li>
  );
}
