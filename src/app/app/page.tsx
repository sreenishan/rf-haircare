import Link from "next/link";
import { Camera, CalendarCheck, ClipboardList, LineChart } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { activePlan, dosesDue, homePhotoDue, nextReview } from "@/lib/hair";
import { Card, SectionLabel } from "@/components/app-ui";
import { DoseList } from "@/components/dose-list";
import { buttonVariants } from "@/components/ui/button";
import { daysBetween, fmtDate, fmtDateTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

export default async function AppHome() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const plan = activePlan(s, p.id);
  const today = isoDay();
  const doses = plan
    ? dosesDue(plan, new Date()).map((d) => ({ ...d, logged: s.doseLogs.some((l) => l.patientId === p.id && l.date === today && l.itemName === d.itemName && l.time === d.time) }))
    : [];
  const done = doses.filter((d) => d.logged).length;
  const review = nextReview(s, p.id);
  const photoDue = homePhotoDue(s, p);
  const release = s.releases.filter((r) => r.patientId === p.id).sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))[0];
  const hasIntake = s.intakes.some((i) => i.patientId === p.id);
  const nextSession = s.treatmentSessions.filter((x) => x.patientId === p.id && x.status === "scheduled" && new Date(x.scheduledAt) > new Date()).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const readyOrder = s.orders.find((o) => o.patientId === p.id && o.status === "ready");
  const week = Math.floor(daysBetween(p.enrolledAt, new Date()) / 7) + 1;

  return (
    <>
      <div className="mb-[14px]">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em]">Hello, {p.name.split(" ")[0]}</h1>
        <p className="text-[13.5px] text-ink-3">Week {week} of your hair treatment</p>
      </div>

      {!hasIntake && (
        <Card className="mb-[12px]">
          <p className="text-[14px] font-medium">Tell your doctor about your hair before the visit</p>
          <p className="mt-[2px] text-[13px] text-ink-2">About 3 minutes. It saves time at the consultation.</p>
          <Link href="/app/questionnaire" className={buttonVariants({ className: "mt-[10px]" })}><ClipboardList size={16} /> Start questionnaire</Link>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Today&rsquo;s treatment</h2>
          {doses.length > 0 && <span className="text-[13px] text-ink-3 tnum">{done} of {doses.length} done</span>}
        </div>
        {doses.length === 0 ? (
          <p className="mt-[8px] text-[13.5px] text-ink-3">{plan ? "Nothing due today." : "Your doctor will add your treatment plan after your visit."}</p>
        ) : (
          <>
            <div className="mt-[10px] h-[8px] overflow-hidden rounded-full bg-surface shadow-[var(--shadow-inset-sm)]">
              <div className="h-full rounded-full bg-accent" style={{ width: `${(done / doses.length) * 100}%` }} />
            </div>
            <DoseList doses={doses} back="/app" />
          </>
        )}
      </Card>

      <SectionLabel>Coming up</SectionLabel>
      <div className="space-y-[10px]">
        {photoDue && (
          <Card className="flex items-center gap-[12px]">
            <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[10px] bg-warn-soft text-warn"><Camera size={19} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium">Monthly photos are due</p>
              <p className="text-[12.5px] text-ink-3">Takes 2 minutes with the outline guide</p>
            </div>
            <Link href="/app/photos" className={buttonVariants({ size: "sm" })}>Take</Link>
          </Card>
        )}
        {review && (
          <Card className="flex items-center gap-[12px]">
            <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[12px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]"><CalendarCheck size={19} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium">{review.label}</p>
              <p className="text-[12.5px] text-ink-3">{fmtDate(review.dueDate)}{review.slot ? `, ${review.slot}` : ""} · {review.mode === "online" ? "Online video" : "At the clinic"}</p>
            </div>
            <Link href="/app/reviews" className="text-[13px] font-medium text-accent">View</Link>
          </Card>
        )}
        {nextSession && (
          <Card className="flex items-center gap-[12px]">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium">Next {s.packages.find((k) => k.id === nextSession.packageId)?.sessionType} session</p>
              <p className="text-[12.5px] text-ink-3">{fmtDateTime(nextSession.scheduledAt)}</p>
            </div>
            <Link href="/app/shop" className="text-[13px] font-medium text-accent">Change</Link>
          </Card>
        )}
        {readyOrder && (
          <Card>
            <p className="text-[14px] font-medium">Your order is ready to collect</p>
            <p className="text-[12.5px] text-ink-3">{readyOrder.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
          </Card>
        )}
      </div>

      {release && (
        <>
          <SectionLabel>From your doctor</SectionLabel>
          <Card>
            <div className="flex items-start gap-[12px]">
              <span className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-[12px] bg-surface text-ok shadow-[var(--shadow-inset-sm)]"><LineChart size={19} /></span>
              <div>
                <p className="text-[14px] font-medium">New progress view</p>
                <p className="mt-[2px] text-[13px] leading-[19px] text-ink-2">&ldquo;{release.note}&rdquo;</p>
                <Link href="/app/progress" className="mt-[6px] inline-block text-[13px] font-medium text-accent">See your photos</Link>
              </div>
            </div>
          </Card>
        </>
      )}

      {s.templates.expectNotes.length > 0 && (
        <>
          <SectionLabel>Good to know</SectionLabel>
          <Card>
            <p className="text-[14px] font-medium">{s.templates.expectNotes[0].title}</p>
            <p className="mt-[4px] text-[13px] leading-[19px] text-ink-2">{s.templates.expectNotes[0].body}</p>
            <Link href="/app/expect" className="mt-[6px] inline-block text-[13px] font-medium text-accent">More from your doctor</Link>
          </Card>
        </>
      )}
    </>
  );
}
