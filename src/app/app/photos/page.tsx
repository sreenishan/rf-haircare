import Link from "next/link";
import { Camera, Check } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { HOME_VIEW } from "@/lib/constants";
import { hasConsent, homePhotoCycle } from "@/lib/hair";
import { Card, CardTitle, ScreenTitle, Stack } from "@/components/app-ui";
import { ViewDrawing } from "@/components/view-drawing";
import { ErrorBanner } from "@/components/form-bits";
import { softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Monthly photos" };

const TIPS = [
  "Use the same room and the same light each month. Daylight from a window is best.",
  "Keep your hair dry and combed as usual, with no oil.",
  "Ask someone to hold the phone for the top and the back.",
];

export default async function AppPhotos({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const { views, done, next, nextDue } = homePhotoCycle(s, p);
  const mine = s.photos.filter((x) => x.patientId === p.id && x.source === "home").sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  const consent = hasConsent(s, p.id, "clinical_record");
  const withdrawn = s.consents.some((c) => c.patientId === p.id && c.purpose === "clinical_record" && c.revokedAt);

  return (
    <>
      <ScreenTitle
        title={consent && !next ? "Photos sent" : "Monthly photos"}
        subtitle={consent && !next ? `Thank you. The next ones are due on ${fmtDate(nextDue)}.` : "The same views each month, so your doctor can compare them. An outline on the screen helps you."}
      />
      <ErrorBanner message={error} />
      <Stack>
        {!consent ? (
          <Card className="max-w-[720px]">
            <p className="text-[15.5px] leading-[1.5]">{withdrawn ? "You have withdrawn your consent for your clinical record, so new photos can't be saved. Talk to your clinic to start again." : "You can send photos after your first visit, once you have signed the consent form at the clinic."}</p>
          </Card>
        ) : (
          <ul className="grid gap-[12px] lg:grid-cols-3 lg:gap-[18px]">
            {views.map((v) => {
              const sent = done.includes(v);
              const main = v === next;
              return (
                <li key={v}>
                  <Card className="flex h-full items-center gap-[14px] p-[14px] lg:flex-col lg:items-start">
                    <span className="relative grid size-[78px] shrink-0 place-items-center rounded-[14px] bg-[#103829] text-[#5df2a3] lg:h-[190px] lg:w-full">
                      <ViewDrawing view={v} className="size-[58px] lg:size-[130px]" />
                      {sent && <span className="absolute -bottom-[5px] -right-[5px] grid size-[28px] place-items-center rounded-full border-2 border-[#fff] bg-accent text-white lg:bottom-[10px] lg:right-[10px]"><Check size={16} aria-hidden /></span>}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-[16px] font-semibold">{HOME_VIEW[v]?.label}</h2>
                      <p className="text-[14px] leading-[1.45] text-ink-3">{sent ? "Sent" : HOME_VIEW[v]?.guide}</p>
                    </div>
                    <Link href={`/app/photos/capture?view=${v}`} aria-label={`${sent ? "Take again" : "Take"}: ${HOME_VIEW[v]?.label}`} className={cn(main ? softPrimary : softQuiet, "lg:w-full")}>
                      {!sent && <Camera size={18} aria-hidden />}{sent ? "Again" : "Take"}
                    </Link>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}

        <Card>
          <CardTitle>For a clear photo</CardTitle>
          <ul className="grid gap-[9px] text-[15px] leading-[1.45] text-ink-2">
            {TIPS.map((t) => <li key={t} className="flex gap-[10px]"><Check size={20} className="mt-[1px] shrink-0 text-accent" aria-hidden />{t}</li>)}
          </ul>
        </Card>

        {mine.length > 0 && (
          <section>
            <h2 className="mb-[10px] text-[18px] font-bold tracking-[-0.02em]">Photos you have sent</h2>
            <ul className="grid grid-cols-2 gap-[12px] sm:grid-cols-3 lg:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
              {mine.slice(0, 8).map((x) => (
                <li key={x.id} className="overflow-hidden rounded-[14px] border border-[#eddfbc] bg-[#fff]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photos/${x.id}`} alt="" loading="lazy" className="aspect-[4/3] w-full bg-[#f9ebca] object-cover" />
                  <p className="px-[12px] py-[9px] text-[14.5px] font-semibold leading-[1.35]">{HOME_VIEW[x.view]?.label}<span className="block text-[14px] font-normal text-ink-3">{fmtDate(x.takenAt)}</span></p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Stack>
    </>
  );
}
