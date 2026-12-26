import { redirect } from "next/navigation";
import { cancelFirstVisit } from "@/app/actions/visits";
import { requirePatient } from "@/lib/auth";
import { busyTimes } from "@/lib/day";
import { DAYS_AHEAD, NOTICE_MINUTES, VISIT_MINUTES, needsFirstVisit, openVisit } from "@/lib/first-visit";
import { recordConsent } from "@/lib/questions";
import { clinicOfPatient, doctorsHere, worksAt } from "@/lib/clinics";
import { db } from "@/lib/store";
import { Card, ScreenTitle } from "@/components/app-ui";
import { FirstVisitForm } from "@/components/first-visit-form";
import { ErrorBanner } from "@/components/form-bits";
import { fmtDateTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Book a visit" };

export default async function AppVisit({ searchParams }: { searchParams: Promise<{ error?: string; video?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error, video } = await searchParams;
  const s = await db();
  const visit = openVisit(s, p.id);
  if (p.status !== "active") redirect("/app");
  const first = visit ? visit.purpose === "first" : needsFirstVisit(s, p);
  const clock = new Date();
  const started = visit && (visit.status === "arrived" || new Date(visit.scheduledAt) <= clock);
  // A first visit can be at any clinic; later calls are with the patient's own clinic.
  const clinics = first ? s.clinics.filter((c) => doctorsHere(s, c.id).length) : [clinicOfPatient(s, p)];
  const active = doctorsHere(s).filter((u) => clinics.some((c) => worksAt(u, c.id)));
  // A patient in treatment talks to their own doctor.
  const own = active.filter((u) => u.id === p.doctorId);
  const doctors = (first || !own.length ? active : own).map((u) => ({ id: u.id, name: u.name, title: u.qualifications || u.title, clinicIds: u.clinicIds ?? [] }));
  // Only when each doctor is taken: no names and no visit numbers go to the patient's phone.
  const busy = busyTimes(s, isoDay(clock), DAYS_AHEAD + 1).filter((b) => !visit || b.visitId !== visit.id).map(({ doctorId, clinicId, away, date, start, end }) => ({ doctorId, clinicId, away, date, start, end }));

  return (
    <>
      <ScreenTitle back={{ href: "/app", label: "Home" }} title={first ? (visit ? "Change your visit" : "Book your first visit") : visit ? "Change your video call" : "Book a video call"} subtitle={visit ? visit.status === "requested" ? `You asked for ${fmtDateTime(visit.scheduledAt)}. The clinic confirms the new time.` : `Now booked for ${fmtDateTime(visit.scheduledAt)}. If you ask for a new time, you give up this one, and the clinic has to confirm the new one.` : first ? "Choose a doctor and a time that suits you. The clinic confirms it." : "Talk to your doctor from home. Choose a time, and the clinic confirms it."} />
      <ErrorBanner message={error} />
      <div className="max-w-[760px]">
      {started ? (
        <Card><p className="text-[15.5px] leading-[1.5]">Your visit has already started, so it can&rsquo;t be changed here. Please speak to the clinic.</p></Card>
      ) : (
        <>
          <FirstVisitForm
            clinics={clinics.map(({ id, name, address }) => ({ id, name, address }))}
            doctors={doctors}
            busy={busy}
            now={{ today: isoDay(clock), minute: clock.getHours() * 60 + clock.getMinutes() + NOTICE_MINUTES }}
            daysAhead={DAYS_AHEAD}
            minutes={visit?.durationMin ?? VISIT_MINUTES}
            chooseMode={first}
            online={visit ? visit.mode === "online" : !first || video === "1"}
            needsConsent={recordConsent(s, p.id) !== "yes"}
            current={visit && { clinicId: visit.clinicId, doctorId: visit.doctorId, date: isoDay(new Date(visit.scheduledAt)) }}
          />
          {visit && (
            <details className="mt-[12px]">
              <summary className="flex h-[46px] cursor-pointer list-none items-center justify-center rounded-[12px] text-[15px] font-semibold text-critical hover:bg-critical-soft">{first ? "Cancel this visit" : "Cancel this video call"}</summary>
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
