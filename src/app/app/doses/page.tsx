import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { activePlan, adherence, dosesDue } from "@/lib/hair";
import { Card, ScreenTitle, SectionLabel } from "@/components/app-ui";
import { DoseList } from "@/components/dose-list";
import { ReminderToggle } from "@/components/reminder-toggle";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, fmtDay, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Doses" };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function DosesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const plan = activePlan(s, p.id);
  const today = isoDay();
  const doses = plan ? dosesDue(plan, new Date()).map((d) => ({ ...d, logged: s.doseLogs.some((l) => l.patientId === p.id && l.date === today && l.itemName === d.itemName && l.time === d.time) })) : [];
  const week = plan
    ? Array.from({ length: 7 }, (_, i) => {
        const d = addDays(new Date(), -(7 - i));
        const due = dosesDue(plan, d).length;
        const logged = Math.min(due, s.doseLogs.filter((l) => l.patientId === p.id && l.date === isoDay(d)).length);
        return { d, due, logged };
      })
    : [];
  const adh = adherence(s, p.id, 28);

  return (
    <>
      <ScreenTitle title="My doses" subtitle="Tap Taken after each dose. Your doctor sees how you're getting on." />
      <ErrorBanner message={error} />
      {!plan ? (
        <Card><p className="text-[13.5px] text-ink-3">No plan yet. Your doctor adds it after your visit.</p></Card>
      ) : (
        <>
          <Card>
            <h2 className="text-[15px] font-semibold">Today</h2>
            {doses.length ? <DoseList doses={doses} back="/app/doses" /> : <p className="mt-[6px] text-[13.5px] text-ink-3">Nothing due today.</p>}
            <div className="mt-[12px] border-t border-line pt-[12px]">
              <ReminderToggle times={doses.filter((d) => !d.logged).map((d) => ({ time: d.time, label: `${d.itemName}: ${d.dose}` }))} />
            </div>
          </Card>

          <SectionLabel>Last 7 days</SectionLabel>
          <Card>
            <div className="grid grid-cols-7 gap-[6px] text-center">
              {week.map((w) => {
                const full = w.due > 0 && w.logged === w.due;
                return (
                  <div key={w.d.toISOString()}>
                    <p className="text-[11px] text-ink-3">{DAYS[w.d.getDay()]}</p>
                    <div className={cn("mx-auto mt-[4px] flex h-[36px] w-[36px] items-center justify-center rounded-full text-[12px] font-medium tnum", full ? "bg-accent text-white shadow-[var(--shadow-accent)]" : cn("bg-surface shadow-[var(--shadow-inset-sm)]", w.due === 0 ? "text-ink-3" : w.logged > 0 ? "text-accent" : "font-semibold text-critical"))}>
                      {w.due === 0 ? "–" : `${w.logged}/${w.due}`}
                    </div>
                    <p className="mt-[2px] text-[11.5px] text-ink-3">{fmtDay(w.d).split(" ")[0]}</p>
                  </div>
                );
              })}
            </div>
            <p className="mt-[12px] text-[13px] text-ink-2">Last 4 weeks: <span className="font-semibold">{adh.pct}%</span> of doses logged.</p>
          </Card>

          <SectionLabel>Your plan</SectionLabel>
          <Card>
            <ul className="space-y-[12px]">
              {plan.items.map((i) => (
                <li key={i.name}>
                  <p className="text-[14px] font-medium">{i.name}</p>
                  <p className="text-[12.5px] text-ink-3">{i.dose} · {i.times.join(", ")}{i.weekdays ? ` · ${i.weekdays.map((d) => DAYS[d]).join(", ")}` : " · every day"}</p>
                  {i.instructions && <p className="text-[12.5px] text-ink-2">{i.instructions}</p>}
                </li>
              ))}
            </ul>
            {plan.advice && <p className="mt-[12px] border-t border-line pt-[10px] text-[13px] text-ink-2">{plan.advice}</p>}
          </Card>
        </>
      )}
    </>
  );
}
