import Link from "next/link";
import { notFound } from "next/navigation";
import { finishVideoCall, startCare } from "@/app/actions/appointments";
import { CallRoom } from "@/components/call/call-room";
import { ErrorBanner } from "@/components/form-bits";
import { SentPhotos } from "@/components/questions/sent-photos";
import { Card, CardHead, SoftPage, softInput, softPrimary, softQuiet } from "@/components/ui/soft";
import { requireUser } from "@/lib/auth";
import { visitName } from "@/lib/first-visit";
import { activePlan, adherence } from "@/lib/hair";
import { PROBLEM } from "@/lib/patient-care";
import { db } from "@/lib/store";
import { cn, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Video call" };

/** The doctor's side of a video call a patient booked: the call, what the patient sent, and the note. */
export default async function VisitRoom({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { error } = await searchParams;
  const s = await db();
  const a = s.appointments.find((x) => x.id === id && x.mode === "online");
  const p = a && s.patients.find((x) => x.id === a.patientId);
  if (user.role !== "doctor" || !a || !p || p.status === "erased") notFound();
  const plan = activePlan(s, p.id);
  const open = a.status === "booked" || a.status === "arrived";
  const tick = "flex cursor-pointer items-start gap-[10px] text-[15px] leading-[1.5]";
  const box = "mt-[3px] size-[18px] shrink-0 accent-[#164734]";
  const facts: [string, string | undefined][] = [
    ["Problem", a.concern || undefined],
    ["Hair loss", a.purpose === "first" ? undefined : PROBLEM[p.pattern]],
    ["Age", String(p.age)],
    ["Mobile", p.phone],
    ["Treatment", plan?.regimenName],
    ["Doses taken, 14 days", plan && p.appActivatedAt ? `${adherence(s, p.id, 14).pct}%` : undefined],
  ];

  return (
    <SoftPage
      title={`${visitName(a)}: ${p.name}`}
      back={{ href: "/appointments", label: "Appointments" }}
      text={`${fmtDateTime(a.scheduledAt)}. ${p.uhid}`}
      actions={
        <div className="flex flex-wrap gap-[8px]">
          {s.intakes.some((x) => x.patientId === p.id) && <Link href={`/patients/${p.id}/intake`} target="_blank" className={cn(softQuiet, "bg-[#fff]")}>Health answers</Link>}
          <Link href={`/patients/${p.id}`} target="_blank" className={cn(softQuiet, "bg-[#fff]")}>Open record</Link>
        </div>
      }
    >
      <ErrorBanner message={error} />
      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-[18px]">
          {open && <CallRoom room={`v${a.id}`} side="doctor" other={p.name} canJoin />}
          <SentPhotos s={s} patientId={p.id} name={p.name} />
        </div>
        <div className="grid min-w-0 gap-[18px]">
          <Card delay={60}>
            <CardHead title="About the patient" />
            <dl className="grid gap-[9px] px-[20px] pb-[18px] text-[15px]">
              {facts.map(([k, v]) => v && <div key={k} className="flex justify-between gap-[16px]"><dt className="shrink-0 text-[#2f5242]">{k}</dt><dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">{v}</dd></div>)}
            </dl>
          </Card>
          <Card delay={120}>
            <CardHead title={open ? "After the call" : a.status === "enrolled" ? "This call is finished" : "This call is not open"} />
            {!open ? (
              <p className="px-[20px] pb-[20px] text-[15px] leading-[1.5]">{a.status === "enrolled" ? a.closedNote || "Care has started. The notes are in the record." : a.status === "requested" ? "Accept the request under Appointments first." : "The visit was cancelled or missed."}</p>
            ) : (
              <form action={a.purpose === "first" ? startCare : finishVideoCall} className="grid gap-[13px] px-[20px] pb-[20px]">
                <input type="hidden" name="appointmentId" value={a.id} />
                <input type="hidden" name="back" value={`/appointments/${a.id}/room`} />
                <label className={tick}><input type="checkbox" name="identity" required className={box} /> I checked who the patient is (name, age and mobile).</label>
                <label className={tick}><input type="checkbox" name="teleConsent" required className={box} /> The patient agreed to a video call.</label>
                {a.purpose === "video" && <textarea name="outcome" required minLength={5} maxLength={1000} rows={4} placeholder="What you saw, what you advised, any change to the treatment" aria-label="Your note" className={cn(softInput, "h-auto py-[10px]")} />}
                <button type="submit" className={cn(softPrimary, "h-[48px]")}>{a.purpose === "first" ? "Finish and start care" : "Finish and save the note"}</button>
                <p className="text-[14px] leading-[1.5] text-[#2f5242]">{a.purpose === "first" ? "This opens the record, where you write the examination and the treatment. " : ""}Finishing also ends the call for the patient. The Telemedicine Practice Guidelines 2020 apply.</p>
              </form>
            )}
          </Card>
        </div>
      </div>
    </SoftPage>
  );
}
