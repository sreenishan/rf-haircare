import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { activePlan, adherence, baselineStatus } from "@/lib/hair";
import { SCALE_LABEL, VIEW_LABEL } from "@/lib/constants";
import { closeReview } from "@/app/actions/reviews";
import { Panel } from "@/components/ui/panel";
import { SoftPage, softQuiet } from "@/components/ui/soft";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { PhotoFrame } from "@/components/photo-frame";
import { CallRoom } from "@/components/call/call-room";
import { SentPhotos } from "@/components/questions/sent-photos";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { hmLabel } from "@/lib/slots";
import { cn, fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Online review" };

/** The online review template: video, photos side by side, adherence, and the outcome. */
export default async function ReviewRoom({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { error } = await searchParams;
  const s = await db();
  const r = s.reviews.find((x) => x.id === id);
  if (!r) notFound();
  const p = s.patients.find((x) => x.id === r.patientId);
  if (!p || p.status === "erased") notFound();
  const base = baselineStatus(s, p);
  const view = base.need[1] ?? base.need[0];
  const before = base.have.get(view);
  const latest = s.photos.filter((ph) => ph.patientId === p.id && ph.view === view && ph.id !== before?.id).sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
  const adh = adherence(s, p.id, 28);
  const plan = activePlan(s, p.id);
  const grade = s.gradings.filter((g) => g.patientId === p.id).sort((a, b) => b.date.localeCompare(a.date))[0];
  const back = `/reviews/${id}/room`;

  return (
    <SoftPage
      title={`Online review: ${p.name}`}
      back={{ href: "/reviews?tab=online", label: "Online reviews" }}
      text={`${r.label}, ${fmtDate(r.dueDate)}${r.slot ? `, ${hmLabel(r.slot)}` : ""}. ${p.uhid}`}
      actions={<Link href={`/patients/${p.id}`} className={cn(softQuiet, "bg-[#fff]")}>Open record</Link>}
    >
      <ErrorBanner message={error} />
      <div className="grid grid-cols-12 gap-[20px]">
        <div className="col-span-12 space-y-[20px] xl:col-span-7">
          {user.role === "doctor" && r.status === "scheduled" && <CallRoom room={`r${r.id}`} side="doctor" other={p.name} canJoin={r.mode === "online"} closedText="Change this review to Online to call the patient." />}
          <SentPhotos s={s} patientId={p.id} name={p.name} />
          <Panel title={`Photos side by side: ${VIEW_LABEL[view]}`} actions={<Link href={`/patients/${p.id}/photos/compare?view=${view}`} className="text-[13px] font-medium text-accent hover:underline">Full comparison</Link>}>
            {before && latest ? (
              <div className="grid gap-[12px] sm:grid-cols-2">
                <PhotoFrame photo={before} />
                <PhotoFrame photo={latest} />
              </div>
            ) : (
              <p className="text-[13px] text-ink-3">Not enough photos of this view yet. Ask the patient to take this month&rsquo;s home photos in the app.</p>
            )}
          </Panel>
        </div>
        <div className="col-span-12 space-y-[20px] xl:col-span-5">
          <Panel title="Since the last visit">
            <dl className="space-y-[10px] text-[13.5px]">
              <div className="flex justify-between"><dt className="text-ink-3">Doses logged, 28 days</dt><dd className="font-medium">{p.appActivatedAt ? `${adh.pct}%` : "App not active"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-3">Latest grade</dt><dd className="font-medium">{grade ? `${SCALE_LABEL[grade.scale]} ${grade.value}` : "–"}</dd></div>
              <div className="flex justify-between gap-[12px]"><dt className="text-ink-3">Plan</dt><dd className="text-right font-medium">{plan?.regimenName ?? "None"}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-3">Home photos</dt><dd className="font-medium">{s.photos.filter((ph) => ph.patientId === p.id && ph.source === "home").length}</dd></div>
            </dl>
          </Panel>
          {r.status === "scheduled" ? (
            user.role === "doctor" ? (
              <Panel title="Close the review">
                <form action={closeReview} className="space-y-[10px]">
                  <input type="hidden" name="reviewId" value={r.id} />
                  <input type="hidden" name="back" value={back} />
                  <input type="hidden" name="status" value="attended" />
                  <label className="flex items-start gap-[8px] text-[13px]"><input type="checkbox" name="identity" required className="mt-[3px] accent-[#164734]" /> Patient identity confirmed (name, age and registered mobile)</label>
                  <label className="flex items-start gap-[8px] text-[13px]"><input type="checkbox" name="teleConsent" required className="mt-[3px] accent-[#164734]" /> Patient consented to this teleconsultation</label>
                  <Textarea name="outcome" required minLength={5} placeholder="What you saw, what you advised, any change to the plan" aria-label="Outcome" />
                  <Button type="submit" className="w-full">Save outcome and close</Button>
                </form>
                <p className="mt-[10px] text-[12px] text-ink-3">Telemedicine Practice Guidelines 2020 apply. Change the plan on the Plan &amp; labs tab; release progress from Compare.</p>
              </Panel>
            ) : (
              <Notice tone="info">The treating doctor runs and closes online reviews.</Notice>
            )
          ) : (
            <Panel title="Review closed">
              <Badge tone="ok">Attended</Badge>
              <p className="mt-[8px] text-[13.5px]">{r.outcome}</p>
            </Panel>
          )}
        </div>
      </div>
    </SoftPage>
  );
}
