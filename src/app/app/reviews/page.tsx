import Link from "next/link";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { requestOnlineReview } from "@/app/actions/app";
import { Card, ScreenTitle, SectionLabel } from "@/components/app-ui";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { fmtDate, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews" };

export default async function AppReviews() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const mine = s.reviews.filter((r) => r.patientId === p.id);
  const upcoming = mine.filter((r) => r.status === "scheduled" && r.dueDate >= isoDay()).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const past = mine.filter((r) => r.status !== "scheduled").sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  return (
    <>
      <ScreenTitle title="Reviews" subtitle="Regular reviews keep your treatment on track. If travel is hard, switch to an online video review." />
      {upcoming.length === 0 ? (
        <Card><p className="text-[13.5px] text-ink-3">No reviews booked. Your clinic will book the next one.</p></Card>
      ) : (
        <div className="space-y-[10px]">
          {upcoming.map((r) => {
            const isToday = r.dueDate === isoDay();
            return (
              <Card key={r.id}>
                <div className="flex items-start justify-between gap-[8px]">
                  <div>
                    <p className="text-[15px] font-semibold">{r.label}</p>
                    <p className="text-[13px] text-ink-2">{fmtDate(r.dueDate)}{r.slot ? `, ${r.slot}` : ""}</p>
                  </div>
                  <Badge tone={r.mode === "online" ? "info" : "neutral"}>{r.mode === "online" ? "Online video" : "At the clinic"}</Badge>
                </div>
                {r.mode === "online" ? (
                  <Link href={`/app/reviews/${r.id}`} className={buttonVariants({ className: "mt-[12px] w-full", variant: isToday ? "primary" : "secondary" })}>
                    {isToday ? "Join video review" : "Test camera and join on the day"}
                  </Link>
                ) : (
                  <form action={requestOnlineReview} className="mt-[10px]">
                    <input type="hidden" name="reviewId" value={r.id} />
                    <button type="submit" className="text-[13px] font-medium text-accent hover:underline">Travel is hard? Switch to online video</button>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {past.length > 0 && (
        <>
          <SectionLabel>Earlier</SectionLabel>
          <Card className="divide-y divide-line p-0">
            {past.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-[8px] px-[16px] py-[12px]">
                <div>
                  <p className="text-[14px] font-medium">{r.label}</p>
                  <p className="text-[12.5px] text-ink-3">{fmtDate(r.dueDate)}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
