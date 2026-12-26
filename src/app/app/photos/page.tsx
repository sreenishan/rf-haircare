import Link from "next/link";
import { CheckCircle2, Camera } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { VIEW_GUIDE, VIEW_LABEL, homeViews } from "@/lib/constants";
import { hasConsent } from "@/lib/hair";
import { Card, ScreenTitle, SectionLabel } from "@/components/app-ui";
import { PhotoFrame } from "@/components/photo-frame";
import { buttonVariants } from "@/components/ui/button";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { addDays, fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Monthly photos" };

export default async function AppPhotos({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const interval = s.settings.homePhotoIntervalDays;
  const cycleStart = addDays(new Date(), -interval).getTime();
  const views = homeViews(p.pattern);
  const mine = s.photos.filter((ph) => ph.patientId === p.id && ph.source === "home").sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  const doneThisCycle = views.filter((v) => mine.some((ph) => ph.view === v && new Date(ph.takenAt).getTime() > cycleStart));
  const last = mine[0];
  const nextDue = last ? addDays(last.takenAt, interval) : new Date();
  const consent = hasConsent(s, p.id, "clinical_record");
  const firstTodo = views.find((v) => !doneThisCycle.includes(v));

  return (
    <>
      <ScreenTitle title="Monthly photos" subtitle={`Every ${interval} days, the same views with the on-screen outline. Your doctor sees them next to your clinic photos.`} />
      <ErrorBanner message={error} />
      {!consent ? (
        <Notice tone="warn">You have withdrawn consent for your clinical record, so new photos can&rsquo;t be stored. Talk to your clinic to restart.</Notice>
      ) : (
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">This month</h2>
            <span className="text-[13px] text-ink-3">{doneThisCycle.length} of {views.length}</span>
          </div>
          <ul className="mt-[8px] divide-y divide-line">
            {views.map((v) => {
              const done = doneThisCycle.includes(v);
              return (
                <li key={v} className="flex items-center gap-[12px] py-[12px]">
                  {done ? <CheckCircle2 size={20} className="shrink-0 text-ok" /> : <Camera size={20} className="shrink-0 text-ink-3" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{VIEW_LABEL[v]}</p>
                    <p className="text-[12.5px] leading-[17px] text-ink-3">{VIEW_GUIDE[v]}</p>
                  </div>
                  <Link href={`/app/photos/capture?view=${v}`} className={buttonVariants({ size: "sm", variant: done ? "secondary" : "primary" })}>{done ? "Retake" : "Take"}</Link>
                </li>
              );
            })}
          </ul>
          {firstTodo ? (
            <Link href={`/app/photos/capture?view=${firstTodo}`} className={buttonVariants({ className: "mt-[10px] w-full", size: "lg" })}>Start guided photos</Link>
          ) : (
            <p className="mt-[10px] text-[13px] text-ok">All done for this month. Next photos due {fmtDate(nextDue)}.</p>
          )}
        </Card>
      )}

      <SectionLabel>Tips for photos your doctor can compare</SectionLabel>
      <Card>
        <ul className="list-disc space-y-[4px] pl-[18px] text-[13px] text-ink-2">
          <li>Same room and same light every month, ideally daylight from a window.</li>
          <li>Dry hair, combed the usual way. No hair oil on photo day.</li>
          <li>Ask someone to hold the phone for the crown and top views.</li>
          <li>If the check says the photo is blurred or dark, retake it: those can&rsquo;t be compared.</li>
        </ul>
      </Card>

      {mine.length > 0 && (
        <>
          <SectionLabel>Photos you have sent</SectionLabel>
          <div className="grid grid-cols-2 gap-[10px]">
            {mine.slice(0, 8).map((ph) => <PhotoFrame key={ph.id} photo={ph} aligned={false} />)}
          </div>
          <p className="mt-[8px] text-[12px] text-ink-3">Progress comparisons appear under Progress once your doctor has reviewed them.</p>
        </>
      )}
    </>
  );
}
