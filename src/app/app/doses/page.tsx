import { Check, Droplet, Pill } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { activePlan, adherence, dosesDue, todaysDoses } from "@/lib/hair";
import { hmLabel } from "@/lib/slots";
import { Card, CardTitle, Columns, Row, ScreenTitle, Stack } from "@/components/app-ui";
import { DoseCount, DoseList, DoseProvider } from "@/components/dose-list";
import { ReminderToggle } from "@/components/reminder-toggle";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Doses" };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function DosesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const clock = new Date();
  const plan = activePlan(s, p.id);
  const doses = todaysDoses(s, p.id);
  const week = plan
    ? Array.from({ length: 7 }, (_, i) => {
        const d = addDays(clock, -(7 - i));
        const due = dosesDue(plan, d).length;
        const logged = Math.min(due, s.doseLogs.filter((l) => l.patientId === p.id && l.date === isoDay(d)).length);
        return { d, due, logged };
      })
    : [];
  const adh = adherence(s, p.id, 28);

  return (
    <>
      <ScreenTitle title="My doses" subtitle="Tap the circle after each dose. Your doctor can see how you are doing." />
      <ErrorBanner message={error} />
      {!plan ? (
        <Card className="max-w-[720px]"><p className="text-[15.5px] text-ink-2">Your doctor will add your treatment after your visit.</p></Card>
      ) : (
        <Columns>
          <Stack>
            <DoseProvider doses={doses}>
              <Card className="p-0">
                <div className="flex items-center justify-between px-[18px] pb-[9px] pt-[17px]">
                  <h2 className="text-[18px] font-bold tracking-[-0.02em]">Today</h2>
                  {doses.length > 0 && <span className="text-[14.5px] text-ink-3 tnum"><DoseCount /></span>}
                </div>
                {doses.length ? <DoseList back="/app/doses" nowHM={clock.toTimeString().slice(0, 5)} hadError={Boolean(error)} /> : <p className="px-[18px] pb-[18px] text-[15px] text-ink-2">No doses today.</p>}
              </Card>
            </DoseProvider>
            <Card>
              <ReminderToggle times={doses.filter((d) => !d.logged).map((d) => ({ time: d.time, label: `${d.itemName}: ${d.dose}` }))} />
            </Card>
          </Stack>
          <Stack>
            <Card>
              <CardTitle>Last 7 days</CardTitle>
              <ul className="grid grid-cols-7 text-center">
                {week.map((w) => {
                  const full = w.due > 0 && w.logged === w.due;
                  return (
                    <li key={w.d.toISOString()}>
                      <span className="text-[14px] text-ink-3">{DAYS[w.d.getDay()]}</span>
                      <span role="img" aria-label={w.due ? `${w.logged} of ${w.due} taken` : "No doses"} className={cn("mx-auto mt-[6px] grid size-[38px] place-items-center rounded-full text-[14px] font-semibold tnum", full ? "bg-accent text-white" : w.due === 0 ? "text-ink-3" : "bg-[#f6e9c7]")}>
                        {w.due === 0 ? "–" : full ? <Check size={19} aria-hidden /> : `${w.logged}/${w.due}`}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {adh.due > 0 && <p className="mt-[16px] text-[15px] text-ink-3"><span className="mr-[5px] text-[34px] font-bold leading-none tracking-[-0.04em] text-ink tnum">{adh.pct}%</span> of doses in the last 4 weeks</p>}
            </Card>
            <Card className="p-0">
              <h2 className="px-[18px] pb-[8px] pt-[17px] text-[18px] font-bold tracking-[-0.02em]">My treatment</h2>
              <ul className="divide-y divide-[#eddfbc]">
                {plan.items.map((i) => (
                  <Row
                    key={i.name}
                    icon={i.kind === "tablet" || i.kind === "supplement" ? <Pill size={23} aria-hidden /> : <Droplet size={23} aria-hidden />}
                    title={i.name}
                    detail={
                      <>
                        {i.dose}, {i.times.map(hmLabel).join(" and ")}{i.weekdays ? `, ${i.weekdays.map((d) => DAYS[d]).join(", ")}` : ", every day"}
                        {i.instructions && <span className="block text-ink-2">{i.instructions}</span>}
                      </>
                    }
                  />
                ))}
              </ul>
              {plan.advice && <p className="border-t border-[#eddfbc] px-[18px] py-[14px] text-[15px] leading-[1.5] text-ink-2">{plan.advice}</p>}
            </Card>
          </Stack>
        </Columns>
      )}
    </>
  );
}
