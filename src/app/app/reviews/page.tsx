import Link from "next/link";
import { MessageCircleQuestion, Video } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { requestOnlineReview } from "@/app/actions/app";
import { hmLabel } from "@/lib/slots";
import { Card, Columns, Row, ScreenTitle, Stack } from "@/components/app-ui";
import { StatusBadge } from "@/components/ui/badge";
import { softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtDate, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews" };

export default async function AppReviews() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const today = isoDay();
  const mine = s.reviews.filter((r) => r.patientId === p.id);
  const open = mine.filter((r) => r.status === "scheduled").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const past = mine.filter((r) => r.status !== "scheduled").sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="Reviews" subtitle="Your doctor checks how the treatment is working. If travel is hard, choose video." />
      <Columns>
        <Stack>
          {open.length === 0 && <Card><p className="text-[15.5px] text-ink-2">No review is booked. The clinic will book the next one.</p></Card>}
          {open.map((r) => {
            const isToday = r.dueDate === today;
            const online = r.mode === "online";
            return (
              <Card key={r.id}>
                <p className="text-[15px] font-semibold text-accent">{r.label}</p>
                <p className="mt-[3px] text-[21px] font-bold leading-[1.25] tracking-[-0.02em]">{isToday ? "Today" : fmtDate(r.dueDate)}{r.slot ? `, ${hmLabel(r.slot)}` : ""}</p>
                {r.dueDate < today ? (
                  <p className="mt-[4px] text-[15px] text-[#8f4a06]">This date has passed. Please call the clinic for a new time.</p>
                ) : (
                  <>
                    <p className="mt-[4px] text-[15px] text-ink-2">{online ? "On video" : "At the clinic"}</p>
                    {online ? (
                      <Link href={`/app/reviews/${r.id}`} className={cn(isToday ? softPrimary : softQuiet, "mt-[14px]")}><Video size={19} aria-hidden /> {isToday ? "Join" : "Test my camera"}</Link>
                    ) : (
                      <form action={requestOnlineReview} className="mt-[14px]">
                        <input type="hidden" name="reviewId" value={r.id} />
                        <button type="submit" className={softQuiet}><Video size={19} aria-hidden /> Change to video</button>
                      </form>
                    )}
                  </>
                )}
              </Card>
            );
          })}
          <Card>
            <h2 className="text-[17px] font-bold tracking-[-0.02em]">Need to talk before that?</h2>
            <div className="mt-[12px] flex flex-wrap gap-[8px]">
              <Link href="/app/visit" className={softQuiet}><Video size={19} aria-hidden /> Book a video call</Link>
              <Link href="/app/ask" className={softQuiet}><MessageCircleQuestion size={19} aria-hidden /> Send a question</Link>
            </div>
          </Card>
        </Stack>
        {past.length > 0 && (
          <Card className="p-0">
            <h2 className="px-[18px] pb-[8px] pt-[17px] text-[18px] font-bold tracking-[-0.02em]">Earlier</h2>
            <ul className="divide-y divide-[#eddfbc]">
              {past.map((r) => <Row key={r.id} title={r.label} detail={fmtDate(r.dueDate)}><StatusBadge status={r.status} /></Row>)}
            </ul>
          </Card>
        )}
      </Columns>
    </>
  );
}
