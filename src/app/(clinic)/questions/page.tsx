import Link from "next/link";
import { Phone } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { activePlan, adherence, weekOfCare } from "@/lib/hair";
import { needsFirstVisit } from "@/lib/first-visit";
import { PROBLEM } from "@/lib/patient-care";
import { TOPIC, openQuestions } from "@/lib/questions";
import { LiveRefresh } from "@/components/dashboard/live-refresh";
import { AnswerQuestion } from "@/components/questions/answer-form";
import { PhotoGrid } from "@/components/questions/photo-grid";
import { Card, SoftEmpty, SoftPage, SoftTabs, softQuiet } from "@/components/ui/soft";
import { cn, daysBetween, fmtDateTime } from "@/lib/utils";
import type { Patient, PatientQuestion, Store } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Patient questions" };

const NEXT = { video: "Asked to book a video call", visit: "Asked to come to the clinic" };

/** What patients ask between visits, with their photos. Only their own doctor answers. */
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; open?: string }> }) {
  const user = await requireUser();
  const { tab, open } = await searchParams;
  const s = await db();
  const waiting = openQuestions(s, user);
  const answered = s.questions
    .filter((x) => x.answeredAt)
    .map((x) => ({ x, p: s.patients.find((p) => p.id === x.patientId) }))
    .filter((r): r is { x: PatientQuestion; p: Patient } => Boolean(r.p) && r.p!.status !== "erased" && r.p!.doctorId === user.id)
    .sort((a, b) => b.x.answeredAt!.localeCompare(a.x.answeredAt!));
  const done = tab === "answered";
  const rows = done ? answered.slice(0, 50) : [...waiting].sort((a, b) => Number(String(b.x.id) === open) - Number(String(a.x.id) === open));

  return (
    <SoftPage title="Patient questions" text={waiting.length ? `${waiting.length === 1 ? "1 patient is" : `${waiting.length} questions are`} waiting for your answer.` : "Nobody is waiting for an answer."}>
      <LiveRefresh />
      <SoftTabs label="Questions" current={done ? "answered" : "waiting"} items={[{ key: "waiting", label: "Waiting", href: "/questions", count: waiting.length }, { key: "answered", label: "Answered", href: "/questions?tab=answered", count: answered.length }]} />
      {rows.length === 0 ? (
        <Card className="pt-[16px]">
          <SoftEmpty title={done ? "No answers yet" : "No questions are waiting"}>{done ? "Questions you answer stay here." : "Patients send photos and questions from their app."}</SoftEmpty>
        </Card>
      ) : (
        rows.map(({ x, p }, i) => <Question key={x.id} s={s} x={x} p={p} delay={60 + i * 40} />)
      )}
    </SoftPage>
  );
}

function Question({ s, x, p, delay }: { s: Store; x: PatientQuestion; p: Patient; delay: number }) {
  const days = daysBetween(x.askedAt, new Date());
  const plan = activePlan(s, p.id);
  const isNew = needsFirstVisit(s, p);
  const first = s.photos.some((ph) => ph.patientId === p.id);
  const facts = [
    isNew ? "New, not seen yet" : `${PROBLEM[p.pattern]}, week ${weekOfCare(p)}`,
    `${p.age} years`,
    plan && `${plan.regimenName}${p.appActivatedAt ? `, ${adherence(s, p.id, 14).pct}% of doses taken` : ""}`,
  ].filter(Boolean);
  return (
    <Card delay={delay} className="grid gap-x-[36px] gap-y-[20px] p-[16px] sm:p-[20px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0">
        <h2 className="text-[20px] font-bold tracking-[-0.03em]"><Link href={`/patients/${p.id}`} className="hover:underline">{p.name}</Link></h2>
        <p className="mt-[2px] text-[14.5px] text-[#2f5242]">{facts.join(". ")}</p>
        <p className="mt-[14px] text-[15px] font-semibold text-accent">{TOPIC[x.topic]}</p>
        <p className="mt-[3px] whitespace-pre-line text-[16px] leading-[1.55] [overflow-wrap:anywhere]">{x.body}</p>
        <p className="mt-[6px] text-[14px] text-[#2f5242]">{fmtDateTime(x.askedAt)}{!x.answeredAt && days > 1 && <b className="font-semibold text-[#a11d1d]">, waiting {days} days</b>}</p>
        <div className="mt-[14px] flex flex-wrap gap-[8px]">
          {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} className={softQuiet}><Phone className="size-[17px]" aria-hidden /> Call</a>}
          {first && <Link href={`/patients/${p.id}/photos`} className={softQuiet}>Earlier photos</Link>}
          {s.intakes.some((n) => n.patientId === p.id) && <Link href={`/patients/${p.id}/intake`} className={softQuiet}>Health answers</Link>}
        </div>
      </div>
      <div className="min-w-0">
        {x.photos.length > 0 ? (
          <PhotoGrid urls={x.photos.map((_, i) => `/api/questions/${x.id}/${i}`)} label={p.name} className={cn(x.photos.length < 3 && "sm:grid-cols-2")} />
        ) : (
          <p className="text-[14.5px] text-[#2f5242]">No photos were sent.</p>
        )}
        <div className="mt-[18px]">
          {x.answer ? (
            <div className="rounded-[14px] bg-[#fff1d0] p-[15px]">
              <p className="text-[14.5px] font-semibold text-accent">{x.answeredBy}, {fmtDateTime(x.answeredAt)}</p>
              <p className="mt-[4px] whitespace-pre-line text-[15.5px] leading-[1.55] [overflow-wrap:anywhere]">{x.answer}</p>
              <p className="mt-[8px] text-[14px] text-[#2f5242]">{x.nextStep && `${NEXT[x.nextStep]}. `}{x.seenAt ? `Opened by the patient on ${fmtDateTime(x.seenAt)}.` : "The patient has not opened it yet."}</p>
            </div>
          ) : (
            <AnswerQuestion id={x.id} name={p.name.split(" ")[0]} />
          )}
        </div>
      </div>
    </Card>
  );
}
