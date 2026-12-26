import Link from "next/link";
import QRCode from "qrcode";
import { Check, Smartphone } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { phoneOrigin } from "@/lib/origin";
import { can } from "@/lib/access";
import { activePlan, adherence, baselineStatus, dosesDue, isOverdue, nextReview, packagePaid, packageSessionsDone } from "@/lib/hair";
import { careState } from "@/lib/patient-care";
import { TOPIC } from "@/lib/questions";
import { FEELING_LABEL, followUpText } from "@/lib/followups";
import { VIEW_LABEL } from "@/lib/constants";
import { APP_CODE_MINUTES, appCodeWorks } from "@/lib/app-code";
import { issueAppCode, setPatientStatus } from "@/app/actions/patients";
import { movePatient } from "@/app/actions/clinics";
import { clinicsOf, doctorsHere } from "@/lib/clinics";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { QrDialog } from "@/components/patients/qr-dialog";
import { Card, CardHead, softInput, softPrimary, softQuiet } from "@/components/ui/soft";
import { Input, Select } from "@/components/ui/field";
import { addDays, cn, fmtDate, fmtDay, inr, isoDay } from "@/lib/utils";
import type { Patient, Store } from "@/lib/types";

export const dynamic = "force-dynamic";

const STORY_SHOWN = 8;

export default async function PatientOverview({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ activate?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { activate } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const care = careState(s, p);
  const plan = activePlan(s, id);
  const doses = adherence(s, id, 14);
  const next = nextReview(s, id);
  const pkgs = s.packages.filter((k) => k.patientId === id && k.status !== "cancelled");
  const homePhotos = s.photos.filter((x) => x.patientId === id && x.source === "home").length;
  const canEnrol = can(user, "enrol");
  const canClinical = can(user, "clinicalWrite");
  const steps = p.status === "active" && can(user, "photos") ? visitSteps(s, p, care.newcomer) : undefined;
  const story = storyOf(s, p);
  // Only someone who works at both clinics can move a patient between them.
  const others = (canEnrol || can(user, "users")) && p.status !== "erased" ? clinicsOf(s, user).filter((c) => c.id !== p.clinicId && doctorsHere(s, c.id).length) : [];

  // One bar for each of the last 14 days.
  const days = plan
    ? Array.from({ length: 14 }, (_, i) => {
        const d = addDays(new Date(), i - 14);
        const due = dosesDue(plan, d).length;
        return { d, due, taken: Math.min(due, s.doseLogs.filter((l) => l.patientId === id && l.date === isoDay(d)).length) };
      })
    : [];

  // The QR code must open on the patient's phone, so it never points to "localhost".
  let qr: { svg: string; origin: string; note: string; reachable: boolean } | undefined;
  if (activate && canEnrol && appCodeWorks(p)) {
    const target = await phoneOrigin();
    qr = { ...target, svg: await QRCode.toString(`${target.origin}/activate?code=${p.appCode}`, { type: "svg", margin: 1, color: { dark: "#11392a", light: "#ffffff" } }) };
  }

  return (
    <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      {qr && (
        <QrDialog back={`/patients/${id}`} name={p.name}>
          <div className="mx-auto mt-[12px] w-[min(240px,70vw)]" dangerouslySetInnerHTML={{ __html: qr.svg }} />
          <p className="mt-[10px] text-[15px]">{p.name} scans this with the phone camera.</p>
          <p className="mt-[4px] text-[14px] text-[#2f5242]">Code <span className="font-mono text-[#0c291d]">{p.appCode}</span>. It works once, for {APP_CODE_MINUTES} minutes.</p>
          <p className={cn("mt-[10px] rounded-[11px] bg-[#fff1d0] px-[12px] py-[9px] text-left text-[14px] leading-[20px]", !qr.reachable && "text-[#a11d1d]")}>
            Opens <span className="break-all font-mono">{qr.origin}</span>. {qr.note}
          </p>
        </QrDialog>
      )}

      <div className="grid min-w-0 gap-[18px]">
        {steps && steps.list.some((x) => !x.done) && (
          <Card delay={80}>
            <CardHead title={steps.title} tag={`${steps.list.filter((x) => x.done).length} of ${steps.list.length} done`} />
            <ul>
              {steps.list.map((x) => (
                <li key={x.label} className="border-t border-[#eddfbc]">
                  <Link href={x.href} className="flex items-center gap-[13px] px-[20px] py-[13px] text-[15px] hover:bg-[#fff6df]">
                    <span className={cn("grid size-[24px] shrink-0 place-items-center rounded-full border-2", x.done ? "border-accent bg-accent text-white" : "border-[#a0a78c]")}>{x.done && <Check className="size-[15px]" strokeWidth={3} aria-hidden />}</span>
                    <span className={x.done ? "text-[#2f5242]" : "font-semibold"}>{x.label}{x.done && <span className="sr-only">, done</span>}</span>
                    {x.note && <span className="ml-auto text-right text-[14px] text-[#2f5242]">{x.note}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card delay={120}>
          <CardHead title="Doses taken" href={`/patients/${id}/plan`} link={plan ? "Open the treatment" : canClinical ? "Write the treatment" : "Open"} />
          <div className="px-[20px] pb-[18px]">
            {!plan ? (
              <p className="text-[15px] text-[#2f5242]">No treatment is running. Once one is written, the app reminds the patient of each dose.</p>
            ) : !p.appActivatedAt ? (
              <p className="text-[15px] text-[#2f5242]">Doses are not counted until the patient app is set up.</p>
            ) : (
              <>
                <p><span className="text-[32px] font-bold leading-none tracking-[-0.04em]">{doses.pct}%</span> <span className="text-[15px] text-[#2f5242]">in the last 14 days, {doses.logged} of {doses.due} doses</span></p>
                <div role="img" aria-label={`Doses for each of the last 14 days: ${days.map((x) => `${fmtDay(x.d)}, ${x.taken} of ${x.due}`).join("; ")}`} className="mt-[14px] flex h-[72px] items-end gap-[4px]">
                  {days.map((x) => (
                    <div key={x.d.toISOString()} title={`${fmtDay(x.d)}: ${x.taken} of ${x.due}`} className="flex h-full flex-1 items-end">
                      <div className={cn("money-bar w-full rounded-t-[4px]", x.taken ? "bg-accent" : x.due ? "bg-[#d98f8c]" : "bg-[#f0e3c0]")} style={{ height: `${x.due ? Math.max(8, (x.taken / x.due) * 100) : 6}%` }} />
                    </div>
                  ))}
                </div>
                <p className="mt-[6px] flex justify-between text-[13.5px] text-[#2f5242]"><span>{fmtDay(days[0]?.d)}</span><span>Yesterday</span></p>
              </>
            )}
          </div>
        </Card>

        <Card delay={160}>
          <CardHead title="Everything so far" />
          <ol className="px-[20px] pb-[18px]">{story.slice(0, STORY_SHOWN).map((x, i) => <StoryItem key={i} {...x} last={i === Math.min(story.length, STORY_SHOWN) - 1} />)}</ol>
          {story.length > STORY_SHOWN && (
            <details className="group border-t border-[#eddfbc]">
              <summary className="cursor-pointer list-none px-[20px] py-[13px] text-[14.5px] font-semibold text-accent hover:bg-[#fff6df] group-open:hidden">Show {story.length - STORY_SHOWN} older</summary>
              <ol className="px-[20px] py-[18px]">{story.slice(STORY_SHOWN).map((x, i, a) => <StoryItem key={i} {...x} last={i === a.length - 1} />)}</ol>
            </details>
          )}
        </Card>
      </div>

      <div className="grid min-w-0 gap-[18px]">
        <Card delay={100}>
          <CardHead title="Next review" href={`/patients/${id}/reviews`} link="All reviews" />
          <div className="px-[20px] pb-[18px]">
            {care.needs.includes("missed") && <p className="mb-[10px] rounded-[11px] bg-[#fde8e7] px-[12px] py-[9px] text-[14.5px] font-semibold text-[#a11d1d]">A review was missed. Rebook it under All reviews.</p>}
            {next && !isOverdue(next) ? (
              <>
                <p className="text-[21px] font-bold tracking-[-0.03em]">{fmtDate(next.dueDate)}{next.slot ? `, ${next.slot}` : ""}</p>
                <p className="mt-[2px] text-[15px] text-[#2f5242]">{next.label}, {next.mode === "online" ? "online" : "at the clinic"}</p>
              </>
            ) : (
              <p className="text-[15px] text-[#2f5242]">{care.newcomer ? care.line : "Nothing booked."}</p>
            )}
          </div>
        </Card>

        <Card delay={140}>
          <CardHead title="Sessions" href={`/patients/${id}/sessions`} link={pkgs.length ? "Open" : "Sell a package"} />
          <div className="space-y-[16px] px-[20px] pb-[18px]">
            {pkgs.length === 0 && <p className="text-[15px] text-[#2f5242]">No package yet.</p>}
            {pkgs.map((k) => {
              const done = packageSessionsDone(s, k.id);
              const owed = k.price - packagePaid(k);
              return (
                <div key={k.id}>
                  <div className="flex justify-between gap-[12px] text-[15px]"><span className="font-semibold">{k.name}</span><span className="shrink-0 text-[#2f5242]">{done} of {k.totalSessions} done</span></div>
                  <div className="mt-[8px] flex gap-[4px]" aria-hidden>
                    {Array.from({ length: k.totalSessions }, (_, i) => <i key={i} className={cn("h-[8px] flex-1 rounded-full", i < done ? "bg-accent" : "bg-[#f0e3c0]")} />)}
                  </div>
                  <p className="mt-[7px] text-[14.5px] text-[#2f5242]">{inr(k.price - owed)} paid{owed > 0 && <>, <span className="font-semibold text-[#7d4205]">{inr(owed)} to pay</span></>}</p>
                </div>
              );
            })}
          </div>
        </Card>

        <Card delay={180}>
          <CardHead title="Patient app" />
          <div className="px-[20px] pb-[20px]">
            {p.appActivatedAt ? (
              <>
                <p className="flex items-center gap-[8px] text-[15px] font-semibold"><Smartphone className="size-[18px] text-accent" aria-hidden /> In use since {fmtDate(p.appActivatedAt)}</p>
                <p className="mt-[4px] text-[14.5px] text-[#2f5242]">{homePhotos} {homePhotos === 1 ? "photo" : "photos"} received from home</p>
              </>
            ) : (
              <p className="text-[15px] leading-[22px] text-[#2f5242]">Not set up. The app reminds the patient of doses and shows the progress you share.</p>
            )}
            {canEnrol && p.status === "active" && (
              <form action={issueAppCode} className="mt-[12px]">
                <input type="hidden" name="patientId" value={id} />
                <button type="submit" className={cn(softQuiet, "w-full")}>{p.appActivatedAt ? "Show a new QR code" : "Show QR code"}</button>
                {p.appActivatedAt && <p className="mt-[8px] text-[14px] leading-[20px] text-[#2f5242]">For a new phone, or a patient who can&rsquo;t sign in. It signs them out on other phones.</p>}
              </form>
            )}
          </div>
        </Card>

        {others.length > 0 && (
          <Card delay={210}>
            <CardHead title="Clinic" />
            <div className="px-[20px] pb-[20px]">
              <p className="mb-[14px] text-[15px] text-[#2f5242]">{p.name} is a patient of {s.all!.clinics.find((c) => c.id === p.clinicId)?.name}.</p>
              <SidePanel title="Move to another clinic" note="The whole record moves too. The patient number stays the same." className={cn(softQuiet, "w-full")} button="Move to another clinic">
                <SendForm action={movePatient} hidden={{ patientId: id }} submit="Move patient">
                  <label className="block text-[14.5px] font-semibold">
                    <span className="mb-[6px] block">New clinic and doctor</span>
                    <select name="to" required defaultValue="" className={softInput}>
                      <option value="" disabled>Choose</option>
                      {others.map((c) => <optgroup key={c.id} label={c.name}>{doctorsHere(s, c.id).map((d) => <option key={d.id} value={`${c.id}:${d.id}`}>{d.name}</option>)}</optgroup>)}
                    </select>
                  </label>
                  <p className="text-[14.5px] text-[#2f5242]">Visits still to come keep their day and time. Check that the new doctor is free then.</p>
                </SendForm>
              </SidePanel>
            </div>
          </Card>
        )}

        {canClinical && (
          <Card delay={220}>
            <CardHead title="Treatment status" />
            <form action={setPatientStatus} className="grid gap-[10px] px-[20px] pb-[20px]">
              <input type="hidden" name="patientId" value={id} />
              <Select key={p.status} name="status" defaultValue={p.status} aria-label="Treatment status">
                <option value="active">In treatment</option>
                <option value="completed">Completed</option>
                <option value="discontinued">Stopped</option>
              </Select>
              <Input name="reason" placeholder="Why is it changing?" aria-label="Reason for the change" required />
              <button type="submit" className={softPrimary}>Save the change</button>
              <p className="text-[14px] leading-[20px] text-[#2f5242]">{p.status === "active" ? "Completed and Stopped also end the current treatment and its reminders." : "Back in treatment? Write the treatment again as well."}</p>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}

/** What is left to do for a first visit, or for a review booked today. Ticks come from the record itself. */
function visitSteps(s: Store, p: Patient, newcomer: boolean) {
  if (newcomer) return undefined;
  const at = `/patients/${p.id}`;
  const today = isoDay();
  const isToday = (d?: string) => Boolean(d) && isoDay(new Date(d!)) === today;
  const mine = <T extends { patientId: number }>(rows: T[]) => rows.filter((x) => x.patientId === p.id);
  const review = s.reviews.find((r) => r.patientId === p.id && r.status === "scheduled" && r.dueDate === today);
  if (review)
    return {
      title: "Today's review",
      list: [
        // An online review has no clinic photos.
        ...(review.mode === "online" ? [] : [{ label: "Take the photos", done: mine(s.photos).some((x) => x.source === "clinic" && isToday(x.takenAt)), href: `${at}/photos/capture`, note: "" }]),
        { label: "Write the examination", done: mine(s.caseSheets).some((x) => x.visitDate === today), href: `${at}/case-sheet`, note: "" },
        { label: "Grade the hair loss", done: mine(s.gradings).some((x) => x.date === today), href: `${at}/case-sheet`, note: "" },
        { label: "Share progress with the patient", done: mine(s.releases).some((x) => isToday(x.releasedAt)), href: `${at}/photos/compare`, note: "" },
        { label: "Mark the review as done", done: false, href: `${at}/reviews`, note: "" },
      ],
    };
  const { missing, need } = baselineStatus(s, p);
  return {
    title: "Finish the first visit",
    list: [
      { label: "Take the first photos", done: !missing.length, href: `${at}/photos/capture${missing[0] ? `?view=${missing[0]}` : ""}`, note: missing.length ? `${need.length - missing.length} of ${need.length} taken` : "" },
      { label: "Write the examination", done: mine(s.caseSheets).length > 0, href: `${at}/case-sheet`, note: "" },
      { label: "Write the treatment", done: mine(s.plans).length > 0, href: `${at}/plan`, note: "" },
    ],
  };
}

type Story = { at: string; title: string; text?: string; tone?: "next" | "bad" };

/** The record as one story, newest first. Whatever is booked next stands on top. */
function storyOf(s: Store, p: Patient): Story[] {
  const mine = <T extends { patientId: number }>(rows: T[]) => rows.filter((x) => x.patientId === p.id);
  const past: Story[] = [{ at: p.enrolledAt, title: p.source === "app" ? "Joined in the patient app" : "Added as a patient" }];

  const photoDays = new Map<string, { at: string; home: boolean; views: string[] }>();
  for (const x of mine(s.photos)) {
    const key = `${isoDay(new Date(x.takenAt))} ${x.source}`;
    const day = photoDays.get(key) ?? { at: x.takenAt, home: x.source === "home", views: [] };
    if (!day.views.includes(VIEW_LABEL[x.view])) day.views.push(VIEW_LABEL[x.view]);
    photoDays.set(key, day);
  }
  for (const d of photoDays.values()) past.push({ at: d.at, title: d.home ? "Photos came in from home" : "Photos taken at the clinic", text: d.views.join(", ") });
  for (const x of mine(s.caseSheets)) past.push({ at: x.signedAt, title: "Examined", text: x.diagnosis });
  for (const x of mine(s.plans)) past.push({ at: x.createdAt, title: "Treatment written", text: x.regimenName });
  for (const x of mine(s.reviews)) {
    if (x.status === "attended") past.push({ at: x.attendedAt ?? x.dueDate, title: x.label, text: x.outcome || "Came to the review" });
    else if (x.status === "missed" || isOverdue(x)) past.push({ at: x.dueDate, title: x.label, text: x.rebookedAs ? "Did not come, booked again" : "Did not come", tone: x.rebookedAs ? undefined : "bad" });
  }
  for (const x of mine(s.treatmentSessions)) {
    const k = s.packages.find((y) => y.id === x.packageId);
    if (k && x.status === "done") past.push({ at: x.doneAt ?? x.scheduledAt, title: `${k.sessionType} session ${x.number} of ${k.totalSessions}`, text: x.notes || undefined });
  }
  for (const x of mine(s.followUps)) past.push({ at: x.at, title: "Follow-up", text: followUpText(x) });
  for (const x of mine(s.hairChecks)) past.push({ at: x.at, title: `Weekly check: ${FEELING_LABEL[x.feeling]}`, text: x.note || undefined, tone: x.feeling === "worse" ? "bad" : undefined });
  for (const x of mine(s.questions)) {
    past.push({ at: x.askedAt, title: `Asked the doctor: ${TOPIC[x.topic]}`, text: `${x.body}${x.photos.length ? ` (${x.photos.length} photos)` : ""}` });
    if (x.answeredAt) past.push({ at: x.answeredAt, title: `Answered by ${x.answeredBy}`, text: x.answer });
  }
  for (const x of s.appointments) if (x.patientId === p.id && x.purpose === "video" && x.status === "enrolled") past.push({ at: x.arrivedAt ?? x.scheduledAt, title: "Video call", text: x.closedNote });
  for (const x of mine(s.releases)) past.push({ at: x.releasedAt, title: "Progress shared with the patient", text: VIEW_LABEL[x.view] });

  const ahead: Story[] = [];
  const now = new Date().toISOString();
  for (const x of mine(s.reviews)) if (x.status === "scheduled" && !isOverdue(x)) ahead.push({ at: x.dueDate, title: x.label });
  for (const x of mine(s.treatmentSessions)) if (x.status === "scheduled" && x.scheduledAt > now) ahead.push({ at: x.scheduledAt, title: `${s.packages.find((k) => k.id === x.packageId)?.sessionType ?? "Treatment"} session ${x.number}` });
  const next = p.status === "active" ? ahead.sort((a, b) => a.at.localeCompare(b.at))[0] : undefined;

  const newest = past.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return next ? [{ ...next, text: "Coming next", tone: "next" }, ...newest] : newest;
}

function StoryItem({ at, title, text, tone, last }: Story & { last: boolean }) {
  return (
    <li className={cn("relative pl-[30px]", !last && "pb-[18px] before:absolute before:-bottom-[4px] before:left-[6px] before:top-[18px] before:w-[2px] before:bg-[#e6dab6]")}>
      <span aria-hidden className={cn("absolute left-0 top-[5px] size-[14px] rounded-full", tone === "next" ? "border-[3px] border-accent bg-[#fff]" : tone === "bad" ? "bg-[#c23b36]" : "bg-accent")} />
      <div className="flex justify-between gap-[14px] text-[15px]"><span className="font-semibold">{title}</span><span className="shrink-0 text-[14px] text-[#2f5242]">{fmtDate(at)}</span></div>
      {text && <p className={cn("text-[14.5px] leading-[21px]", tone === "bad" ? "text-[#a11d1d]" : "text-[#2f5242]")}>{text}</p>}
    </li>
  );
}
