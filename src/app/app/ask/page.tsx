import Link from "next/link";
import { CalendarCheck, Video } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { needsFirstVisit } from "@/lib/first-visit";
import { MAX_PHOTOS, MAX_PHOTO_BYTES, TOPIC, newAnswer, recordConsent } from "@/lib/questions";
import { Card, CardTitle, Columns, ScreenTitle, Stack } from "@/components/app-ui";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { AskForm } from "@/components/questions/ask-form";
import { PhotoGrid } from "@/components/questions/photo-grid";
import { MarkSeen } from "@/components/questions/seen";
import { softPrimary } from "@/components/ui/soft";
import { cn, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ask your doctor" };

export default async function AskPage() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const doctor = s.users.find((u) => u.id === p.doctorId)?.name ?? "your doctor";
  const consent = recordConsent(s, p.id);
  const mine = s.questions.filter((x) => x.patientId === p.id).reverse();
  const topics = Object.entries(TOPIC).map(([value, label]) => ({ value, label }));

  return (
    <>
      <LiveRefresh />
      {newAnswer(s, p.id) && <MarkSeen />}
      <ScreenTitle back={{ href: "/app", label: "Home" }} title="Ask your doctor" subtitle={`Send photos and a question to ${doctor}, any time.`} />
      <Columns>
        <Card>
          {consent === "withdrawn" ? (
            <p className="text-[15.5px] leading-[1.5]">You have withdrawn your consent for your clinical record, so nothing new can be saved. Talk to your clinic to start again.</p>
          ) : (
            <AskForm topics={topics} max={MAX_PHOTOS} maxBytes={MAX_PHOTO_BYTES} needsConsent={consent === "ask"} doctor={doctor} phone={s.settings.clinicPhone} />
          )}
        </Card>
        <Stack>
          {mine.length === 0 && (
            <Card>
              <CardTitle>What happens next</CardTitle>
              <ol className="list-decimal space-y-[7px] pl-[20px] text-[15px] leading-[1.5] text-ink-2">
                <li>Your doctor looks at your photos.</li>
                <li>The answer shows here and on Home.</li>
                <li>Your doctor may ask you to book a video call or a visit.</li>
              </ol>
            </Card>
          )}
          {mine.map((x) => (
            <Card key={x.id}>
              <div className="flex items-start justify-between gap-[12px]">
                <h2 className="text-[16.5px] font-bold tracking-[-0.02em]">{TOPIC[x.topic]}</h2>
                <span className={cn("shrink-0 rounded-full px-[11px] py-[3px] text-[13.5px] font-semibold", x.answeredAt ? "bg-[#d9f5e4] text-[#11573a]" : "bg-[#fdf0d8] text-[#7d4205]")}>{x.answeredAt ? "Answered" : "Waiting"}</span>
              </div>
              <p className="text-[14px] text-ink-3">{fmtDateTime(x.askedAt)}</p>
              <p className="mt-[8px] whitespace-pre-line text-[15px] leading-[1.5] [overflow-wrap:anywhere]">{x.body}</p>
              <PhotoGrid urls={x.photos.map((_, i) => `/api/questions/${x.id}/${i}`)} label="your question" className="mt-[12px] grid-cols-4" />
              {x.answer && (
                <div className="mt-[14px] rounded-[14px] bg-[#fff1d0] p-[15px]">
                  <p className="text-[14.5px] font-semibold text-accent">{x.answeredBy}</p>
                  <p className="mt-[4px] whitespace-pre-line text-[15.5px] leading-[1.55] [overflow-wrap:anywhere]">{x.answer}</p>
                  {x.nextStep && (x.nextStep === "video" || needsFirstVisit(s, p) ? (
                    <Link href="/app/visit" className={cn(softPrimary, "mt-[12px]")}>{x.nextStep === "video" ? <><Video size={19} aria-hidden /> Book a video call</> : <><CalendarCheck size={19} aria-hidden /> Book a visit</>}</Link>
                  ) : (
                    <p className="mt-[10px] text-[15px] font-semibold">Please come to the clinic. {s.settings.clinicPhone ? <a href={`tel:${s.settings.clinicPhone.replace(/\s/g, "")}`} className="text-accent underline">Call for a time</a> : "Call the clinic for a time."}</p>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </Stack>
      </Columns>
    </>
  );
}
