import { redirect } from "next/navigation";
import { cancelFirstVisit } from "@/app/actions/visits";
import { requirePatient } from "@/lib/auth";
import { busyTimes } from "@/lib/day";
import { DAYS_AHEAD, NOTICE_MINUTES, VISIT_MINUTES, needsFirstVisit, openVisit } from "@/lib/first-visit";
import { db } from "@/lib/store";
import { Card, ScreenTitle } from "@/components/app-ui";
import { FirstVisitForm } from "@/components/first-visit-form";
import { ErrorBanner } from "@/components/form-bits";
import { fmtDateTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "First visit" };

export default async function AppVisit({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const visit = openVisit(s, p.id);
  if (!visit && !needsFirstVisit(s, p)) redirect("/app");
  const clock = new Date();
  const started = visit && (visit.status === "arrived" || new Date(visit.scheduledAt) <= clock);
  const doctors = s.users.filter((u) => u.role === "doctor" && u.active).map((u) => ({ id: u.id, name: u.name, title: u.title }));
  // Only when each doctor is taken: no names and no visit numbers go to the patient's phone.
  const busy = busyTimes(s, isoDay(clock)).filter((b) => !visit || b.visitId !== visit.id).map(({ doctorId, date, start, end }) => ({ doctorId, date, start, end }));

  return (
    <>
      <ScreenTitle back={{ href: "/app", label: "Home" }} title={visit ? "Change your visit" : "Book your first visit"} subtitle={visit ? visit.status === "requested" ? `You asked for ${fmtDateTime(visit.scheduledAt)}. The clinic confirms the new time.` : `Now booked for ${fmtDateTime(visit.scheduledAt)}. If you ask for a new time, you give up this one, and the clinic has to confirm the new one.` : "Choose a doctor and a time that suits you. The clinic confirms it."} />
      <ErrorBanner message={error} />
      <div className="max-w-[760px]">
      {started ? (
        <Card><p className="text-[15.5px] leading-[1.5]">Your visit has already started, so it can&rsquo;t be changed here. Please speak to the clinic.</p></Card>
      ) : (
        <>
          <FirstVisitForm
            doctors={doctors}
            busy={busy}
            now={{ today: isoDay(clock), minute: clock.getHours() * 60 + clock.getMinutes() + NOTICE_MINUTES }}
            daysAhead={DAYS_AHEAD}
            minutes={visit?.durationMin ?? VISIT_MINUTES}
            current={visit && { doctorId: visit.doctorId, date: isoDay(new Date(visit.scheduledAt)) }}
          />
          {visit && (
            <details className="mt-[12px]">
              <summary className="flex h-[46px] cursor-pointer list-none items-center justify-center rounded-[12px] text-[15px] font-semibold text-critical hover:bg-critical-soft">Cancel this visit</summary>
              <form action={cancelFirstVisit} className="pt-[8px]">
                <button type="submit" className="h-[46px] w-full rounded-[12px] bg-critical text-[14.5px] font-semibold text-white">Yes, cancel it</button>
              </form>
            </details>
          )}
        </>
      )}
      </div>
    </>
  );
}
