import Link from "next/link";
import { CalendarPlus, CalendarX, Camera, IndianRupee, Image as ImageIcon, Inbox, MessageCircleQuestion, PhoneCall, Plus, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/pg";
import { dashboardMetrics } from "@/lib/hair";
import { dayEvents, jobs, moneyByMonth, photoPair, type DayEvent, type Job } from "@/lib/day";
import { VIEW_LABEL } from "@/lib/constants";
import { alignStyle } from "@/components/photo-frame";
import { DayLine } from "@/components/dashboard/day-line";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { MoneyChart } from "@/components/dashboard/money-chart";
import { Card, CardHead } from "@/components/ui/soft";
import { cn, fmtDate, fmtTime, inr } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

const JOBS_SHOWN = 5;

export default async function DashboardPage() {
  const user = await requireUser();
  const owner = user.role === "owner";
  const s = await db();
  const now = new Date();
  const m = dashboardMetrics(s);
  const events = dayEvents(s, user);
  const waiting = owner
    ? (await q<{ demos: number }>("SELECT count(*)::int AS demos FROM demo_requests WHERE contacted_at IS NULL"))[0]
    : { demos: 0 };
  const todo = jobs(s, user, waiting);

  const doctors = s.users.filter((u) => u.role === "doctor" || events.some((e) => e.doctorId === u.id)).filter((u) => u.active || events.some((e) => e.doctorId === u.id));
  const lanes = owner
    ? [
        ...doctors.map((d) => ({ label: shortName(d.name), events: events.filter((e) => e.doctorId === d.id) })),
        { label: "No doctor yet", events: events.filter((e) => !doctors.some((d) => d.id === e.doctorId)) },
      ].filter((l) => l.label !== "No doctor yet" || l.events.length > 0)
    : [
        { label: "First visits", events: events.filter((e) => e.kind === "visit") },
        { label: "Reviews", events: events.filter((e) => e.kind === "review") },
        { label: "Sessions", events: events.filter((e) => e.kind === "session") },
      ];

  const months = moneyByMonth(s);
  const month = months[months.length - 1];
  const newPatients = s.patients.filter((p) => p.status !== "erased" && sameMonth(new Date(p.enrolledAt), now)).length;
  const pair = owner ? undefined : photoPair(s, user, events);

  const targets = [
    { label: "Full set of first photos", ...m.baseline, target: 90, of: "patients" },
    { label: "Patients using the app", ...m.app, target: 60, of: "patients" },
    { label: "Doses logged 5+ days a week, first month", ...m.logging, target: 50, of: "app users" },
    { label: "Six-week reviews on time", ...m.sixWeek, target: 70, of: "due so far" },
  ];

  return (
    <div data-soft className="space-y-[18px] text-[#0c291d]">
      <LiveRefresh />
      <header className="card-in flex flex-wrap items-center justify-between gap-[16px]">
        <div>
          <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.04em] sm:text-[34px]">
            Good {now.getHours() < 12 ? "morning" : now.getHours() < 17 ? "afternoon" : "evening"}, {shortName(user.name)}
          </h1>
          <p className="mt-[7px] text-[16px] text-[#2f5242]">{daySummary(events, now, owner)}</p>
        </div>
        <Link href="/appointments#book" className="inline-flex h-[42px] items-center gap-[7px] rounded-[11px] bg-accent px-[16px] text-[14.5px] font-semibold text-white hover:bg-accent-hover">
          <Plus className="size-[18px]" aria-hidden /> New appointment
        </Link>
      </header>

      {owner && (
        <Card delay={60} className="grid grid-cols-2 lg:grid-cols-4">
          <Figure label={`Received in ${month.long}`} value={inr(month.total)} />
          <Figure label="Still to collect" value={inr(m.revenue.outstanding)} />
          <Figure label={`New patients in ${month.long}`} value={String(newPatients)} />
          <Figure label="Reviews attended on time" value={m.reviewsOnTime.d ? `${m.reviewsOnTime.pct}%` : "–"} />
        </Card>
      )}

      <Card delay={120}>
        <CardHead title={`Today, ${now.toLocaleDateString("en-IN", { weekday: "long" })} ${now.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}`} href="/appointments" link="Appointments" />
        {events.length > 0 ? (
          <DayLine lanes={lanes} now={now.getHours() * 60 + now.getMinutes()} />
        ) : (
          <Empty title="Nobody is booked today">First visits, reviews and sessions show here on their day.</Empty>
        )}
      </Card>

      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Card delay={180}>
          <CardHead title="Needs you" tag={todo.length ? `${todo.length} open` : undefined} />
          {todo.length === 0 ? (
            <Empty title="All done">Missed reviews, new photos and other jobs show here.</Empty>
          ) : (
            <>
              <ul>{todo.slice(0, JOBS_SHOWN).map((j) => <JobRow key={j.key} job={j} />)}</ul>
              {todo.length > JOBS_SHOWN && (
                <details className="border-t border-[#eddfbc]">
                  <summary className="cursor-pointer px-[20px] py-[14px] text-[14.5px] font-semibold text-accent hover:underline">Show {todo.length - JOBS_SHOWN} more</summary>
                  <ul>{todo.slice(JOBS_SHOWN).map((j) => <JobRow key={j.key} job={j} />)}</ul>
                </details>
              )}
            </>
          )}
        </Card>

        {owner ? (
          <Card delay={240}>
            <CardHead title="Money received each month" href="/billing" link="Billing" />
            <div className="px-[20px] pb-[20px]">
              <MoneyChart months={months} />
              <dl className="mt-[16px] grid grid-cols-3 gap-[12px] border-t border-[#eddfbc] pt-[14px]">
                <Small label="Packages, all time" value={inr(m.revenue.packages)} />
                <Small label="Products, all time" value={inr(m.revenue.products)} />
                <Small label="For each patient" value={inr(m.revenue.perPatient)} />
              </dl>
            </div>
          </Card>
        ) : (
          <Card delay={240}>
            {pair ? (
              <>
                <CardHead title={`${pair.patient.name}, ${VIEW_LABEL[pair.after.view].toLowerCase()}`} href={`/patients/${pair.patient.id}/photos/compare?view=${pair.after.view}`} link="Compare photos" />
                <div className="px-[20px] pb-[20px]">
                  <div className="grid grid-cols-2 gap-[8px]">
                    {[pair.before, pair.after].map((ph, i) => (
                      <figure key={ph.id} className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[#fbedcc]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/photos/${ph.id}`} alt={`${VIEW_LABEL[ph.view]}, ${fmtDate(ph.takenAt)}`} className="size-full object-cover" style={alignStyle(ph, true)} />
                        <figcaption className="absolute bottom-[8px] left-[8px] rounded-[7px] bg-[#164734]/85 px-[8px] py-[2px] text-[13px] font-semibold text-white">{i ? "Latest" : "First"}, {fmtDate(ph.takenAt)}</figcaption>
                      </figure>
                    ))}
                  </div>
                  <p className="mt-[10px] text-[14px] text-[#2f5242]">{pair.today ? "Coming today. " : "Newest photos. "}The patient sees this only after you share it.</p>
                </div>
              </>
            ) : (
              <>
                <CardHead title="Photo progress" />
                <Empty title="Nothing to compare yet">When a patient has a second photo of the same view, both show here.</Empty>
              </>
            )}
          </Card>
        )}
      </div>

      <Card delay={300}>
        <CardHead title="Clinic targets" />
        <dl className="grid gap-x-[28px] gap-y-[18px] px-[20px] pb-[20px] sm:grid-cols-2 xl:grid-cols-4">
          {targets.map((t) => (
            <div key={t.label}>
              <dt className="text-[14px] text-[#2f5242]">{t.label}</dt>
              <dd className="mt-[3px]">
                {t.d === 0 ? (
                  <span className="text-[15px] font-semibold">No data yet</span>
                ) : (
                  <span className="text-[14px] text-[#2f5242]"><b className="mr-[6px] text-[20px] tracking-[-0.03em] text-[#0c291d]">{t.pct}%</b>{t.n} of {t.d} {t.of}</span>
                )}
                <span aria-hidden className="relative mt-[8px] block h-[8px] rounded-full bg-[#f0e3c0]">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${t.pct}%` }} />
                  <span className="absolute inset-y-[-3px] w-[2px] bg-[#11392a]" style={{ left: `${t.target}%` }} />
                </span>
                <span className="mt-[6px] block text-[13px] text-[#2f5242]">Target {t.target}%{t.d > 0 && (t.pct >= t.target ? ", reached" : ", not reached yet")}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

const sameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/** "Dr. Meera Shah" → "Dr. Meera"; "Olive Owner" → "Olive". */
function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  return /^dr\.?$/i.test(parts[0]) && parts[1] ? `${parts[0]} ${parts[1]}` : parts[0];
}

function daySummary(events: DayEvent[], now: Date, owner: boolean) {
  if (events.length === 0) return "Nobody is booked today.";
  const visits = `${events.length} ${events.length === 1 ? "visit" : "visits"} today`;
  const here = events.filter((e) => e.state === "here");
  if (owner) {
    const done = events.filter((e) => e.state === "done").length;
    return `${visits}. ${done} finished${here.length ? `, ${here.length} waiting now` : ""}.`;
  }
  const minute = now.getHours() * 60 + now.getMinutes();
  const next = events.find((e) => e.state === "later" && e.start !== null && e.start >= minute);
  const at = next && fmtTime(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, next.start!));
  return [
    here.length === 1 ? `${here[0].name} is waiting now.` : here.length > 1 ? `${here.length} people are waiting now.` : `${visits}.`,
    next && `${next.name} is next at ${at}.`,
  ].filter(Boolean).join(" ");
}

function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-[20px] pb-[26px] pt-[6px]">
      <p className="text-[15px] font-semibold">{title}</p>
      <p className="mt-[3px] text-[14px] text-[#2f5242]">{children}</p>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-[#eddfbc] px-[16px] py-[15px] even:border-l max-lg:[&:nth-child(n+3)]:border-t lg:px-[20px] lg:[&:nth-child(3)]:border-l">
      <p className="text-[14px] text-[#2f5242]">{label}</p>
      <p className="mt-[3px] text-[23px] font-bold leading-[1.2] tracking-[-0.035em] tnum lg:text-[28px]">{value}</p>
    </div>
  );
}

function Small({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-[#2f5242]">{label}</dt>
      <dd className="mt-[2px] text-[15px] font-semibold tnum">{value}</dd>
    </div>
  );
}

const JOB_ICON: Record<Job["icon"], [LucideIcon, string]> = {
  question: [MessageCircleQuestion, "bg-[#d9f5e4] text-[#11573a]"],
  follow: [PhoneCall, "bg-[#fdeceb] text-[#b42323]"],
  online: [CalendarPlus, "bg-[#f9ebca] text-accent"],
  missed: [CalendarX, "bg-[#fdeceb] text-[#b42323]"],
  camera: [Camera, "bg-[#fdf1dc] text-[#8f4a06]"],
  photos: [ImageIcon, "bg-[#f9ebca] text-accent"],
  money: [IndianRupee, "bg-[#fdf1dc] text-[#8f4a06]"],
  demo: [Inbox, "bg-[#f9ebca] text-accent"],
  referral: [Users, "bg-[#f9ebca] text-accent"],
  privacy: [ShieldCheck, "bg-[#fdeceb] text-[#b42323]"],
};

function JobRow({ job }: { job: Job }) {
  const [Icon, tone] = JOB_ICON[job.icon];
  return (
    <li className="flex flex-wrap items-center gap-x-[14px] gap-y-[10px] border-t border-[#eddfbc] px-[14px] py-[12px] sm:flex-nowrap sm:px-[20px]">
      <span className={cn("flex size-[42px] shrink-0 items-center justify-center rounded-[12px]", tone)}><Icon className="size-[19px]" aria-hidden /></span>
      <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
        <p className="text-[15px] font-semibold">{job.title}</p>
        <p className="text-[14px] text-[#2f5242]">{job.detail}</p>
      </div>
      <Link href={job.href} aria-label={`${job.action}: ${job.title}`} className="inline-flex h-[42px] w-full shrink-0 items-center justify-center rounded-[11px] border border-[#d2c8a8] px-[15px] text-[14.5px] font-semibold text-accent hover:bg-[#f9ebca] sm:w-auto">
        {job.action}
      </Link>
    </li>
  );
}
