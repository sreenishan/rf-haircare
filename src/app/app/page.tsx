import Link from "next/link";
import { Camera, CalendarCheck, CalendarPlus, ClipboardList, PackageCheck, Syringe, Video } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { activePlan, homePhotoCycle, nextReview, todaysDoses } from "@/lib/hair";
import { lostVisit, needsFirstVisit, openVisit } from "@/lib/first-visit";
import { hmLabel } from "@/lib/slots";
import { Card, CardTitle, Columns, Row, Stack } from "@/components/app-ui";
import { DoseList, DoseProvider, DoseRing } from "@/components/dose-list";
import { ReleaseCard } from "@/components/release-card";
import { ErrorBanner } from "@/components/form-bits";
import { softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, daysBetween, fmtDate, fmtDateTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home" };

export default async function AppHome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const clock = new Date();
  const today = isoDay(clock);
  const plan = activePlan(s, p.id);
  const doses = todaysDoses(s, p.id);
  const review = nextReview(s, p.id);
  const visit = openVisit(s, p.id);
  const isNew = needsFirstVisit(s, p);
  const lost = !visit && isNew ? lostVisit(s, p.id) : undefined;
  // Photos can be sent only after the clinic has recorded the consent form.
  const photos = homePhotoCycle(s, p);
  const photoDue = !isNew && photos.remind;
  const release = s.releases
    .filter((r) => r.patientId === p.id)
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))
    .map((r) => ({ r, before: s.photos.find((x) => x.id === r.beforePhotoId), after: s.photos.find((x) => x.id === r.afterPhotoId) }))
    .find((x) => x.before && x.after);
  const hasIntake = s.intakes.some((i) => i.patientId === p.id);
  const nextSession = s.treatmentSessions.filter((x) => x.patientId === p.id && x.status === "scheduled" && new Date(x.scheduledAt) > clock).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0];
  const readyOrder = s.orders.find((o) => o.patientId === p.id && o.status === "ready");
  const note = s.templates.expectNotes[0];
  const week = Math.floor(daysBetween(p.enrolledAt, clock) / 7) + 1;
  const hello = clock.getHours() < 12 ? "Good morning" : clock.getHours() < 17 ? "Good afternoon" : "Good evening";

  const reviewToday = review?.dueDate === today;
  const reviewLate = review && review.dueDate < today;
  const when = review && `${reviewToday ? "Today" : fmtDate(review.dueDate)}${review.slot ? `, ${hmLabel(review.slot)}` : ""}`;

  const doctorSide = (release || note) && (
    <Stack>
      {release?.before && release.after && <ReleaseCard title="From your doctor" release={release.r} before={release.before} after={release.after} doctor={s.users.find((u) => u.id === release.r.releasedBy)?.name} />}
      {note && (
        <Card>
          <CardTitle>Good to know</CardTitle>
          <p className="text-[15.5px] font-semibold">{note.title}</p>
          <p className="mt-[4px] text-[15px] leading-[1.5] text-ink-2">{note.body}</p>
          <Link href="/app/expect" className="mt-[8px] inline-block py-[4px] text-[15px] font-semibold text-accent hover:underline">Read more</Link>
        </Card>
      )}
    </Stack>
  );
  const questions = !hasIntake && (
    <Card>
      <CardTitle>Tell your doctor about your hair</CardTitle>
      <p className="text-[15px] leading-[1.5] text-ink-2">Answer a few questions before the visit. It takes about 3 minutes.</p>
      <Link href="/app/questionnaire" className={cn(visit || !isNew ? softPrimary : softQuiet, "mt-[14px]")}><ClipboardList size={18} aria-hidden /> Answer the questions</Link>
    </Card>
  );

  return (
    <DoseProvider doses={doses}>
      <div className="-mx-[16px] -mt-[20px] bg-[linear-gradient(175deg,#04100e,#0b2b26)] px-[16px] pb-[74px] pt-[14px] text-center text-white lg:-mx-[36px] lg:-mt-[32px] lg:flex lg:min-h-[250px] lg:items-center lg:justify-between lg:px-[44px] lg:pb-[78px] lg:pt-[30px] lg:text-left">
        <div className={cn(!doses.length && "pt-[16px]")}>
          <h1 className="text-[25px] font-bold leading-[1.12] tracking-[-0.04em] lg:text-[40px]">{hello}, {p.name.split(" ")[0]}</h1>
          <p className="mt-[5px] text-[15px] text-[#b7d2ca] lg:text-[18px]">{isNew ? "Your treatment starts with a first visit" : `Week ${week} of your treatment`}</p>
        </div>
        {doses.length > 0 && <DoseRing className="mx-auto mt-[18px] w-[208px] lg:m-0 lg:w-[176px]" />}
      </div>

      <div className="relative -mt-[52px] lg:-mt-[46px]">
        <ErrorBanner message={error} />
        <Columns>
          <Stack>
            {visit ? (
              <Card>
                <p className="text-[15px] font-semibold text-accent">{visit.status === "arrived" ? "You are checked in" : visit.status === "requested" ? "Waiting for the clinic to confirm" : "Your first visit is confirmed"}</p>
                <p className="mt-[4px] text-[21px] font-bold leading-[1.25] tracking-[-0.02em]">{fmtDateTime(visit.scheduledAt)}</p>
                <p className="mt-[4px] text-[15px] text-ink-2">{s.users.find((u) => u.id === visit.doctorId)?.name ?? "With the first free doctor"}, {s.settings.clinicName}</p>
                {visit.movedFrom && <p className="mt-[4px] text-[15px] text-ink-2">You asked to move from {fmtDateTime(visit.movedFrom)}.</p>}
                {visit.status !== "arrived" && new Date(visit.scheduledAt) > clock && <Link href="/app/visit" className={cn(softQuiet, "mt-[14px]")}>Change or cancel</Link>}
              </Card>
            ) : isNew && (
              <Card>
                {lost && (
                  <div className="mb-[14px] rounded-[12px] bg-[#fdf1dc] px-[14px] py-[11px] text-[15px] text-[#8f4a06]">
                    <p className="font-semibold">{lost.title}</p>
                    {lost.message && <p className="mt-[2px]">&ldquo;{lost.message}&rdquo;</p>}
                  </div>
                )}
                <CardTitle>{lost ? "Choose another time" : "Book your first visit"}</CardTitle>
                <p className="text-[15px] leading-[1.5] text-ink-2">Choose a doctor and a time, and the clinic confirms it. The doctor will check your hair and scalp and write your treatment.</p>
                <Link href="/app/visit" className={cn(softPrimary, "mt-[14px] h-[50px] w-full text-[16px]")}><CalendarPlus size={20} aria-hidden /> Choose a time</Link>
              </Card>
            )}

            {doses.length > 0 ? (
              <Card className="p-0"><DoseList back="/app" nowHM={clock.toTimeString().slice(0, 5)} hadError={Boolean(error)} /></Card>
            ) : !isNew && (
              <Card><p className="text-[15.5px] text-ink-2">{plan ? "No doses today." : "Your doctor will add your treatment after your visit."}</p></Card>
            )}

            {doctorSide && questions}

            {(photoDue || review || nextSession || readyOrder) && (
              <Card className="p-0">
                <h2 className="px-[18px] pb-[8px] pt-[17px] text-[18px] font-bold tracking-[-0.02em]">Coming up</h2>
                <ul className="divide-y divide-[#dbe5e2]">
                  {review && (
                    <Row icon={review.mode === "online" ? <Video size={23} aria-hidden /> : <CalendarCheck size={23} aria-hidden />} title={review.label} detail={reviewLate ? `This was due on ${fmtDate(review.dueDate)}. Please call the clinic for a new time.` : `${when}, ${review.mode === "online" ? "on video" : "at the clinic"}`}>
                      {reviewToday && review.mode === "online" ? <Link href={`/app/reviews/${review.id}`} className={softPrimary}>Join</Link> : <Link href="/app/reviews" className={softQuiet}>View</Link>}
                    </Row>
                  )}
                  {photoDue && (
                    <Row icon={<Camera size={23} aria-hidden />} title="Monthly photos" detail={photos.done.length ? `${photos.done.length} of ${photos.views.length} sent` : `${photos.views.length} photos, about 2 minutes`}>
                      <Link href="/app/photos" className={softQuiet}>Take</Link>
                    </Row>
                  )}
                  {nextSession && (
                    <Row icon={<Syringe size={23} aria-hidden />} title={`${s.packages.find((k) => k.id === nextSession.packageId)?.sessionType ?? "Treatment"} session ${nextSession.number}`} detail={fmtDateTime(nextSession.scheduledAt)}>
                      <Link href="/app/shop" className={softQuiet}>Change</Link>
                    </Row>
                  )}
                  {readyOrder && <Row icon={<PackageCheck size={23} aria-hidden />} title="Your order is ready to collect" detail={readyOrder.items.map((i) => `${i.qty} × ${i.name}`).join(", ")} />}
                </ul>
              </Card>
            )}
          </Stack>
          {doctorSide || questions}
        </Columns>
      </div>
    </DoseProvider>
  );
}
