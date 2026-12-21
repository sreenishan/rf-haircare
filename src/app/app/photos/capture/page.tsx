import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { VIEW_LABEL, homeViews } from "@/lib/constants";
import { hasConsent } from "@/lib/hair";
import { savePatientPhoto } from "@/app/actions/app";
import { ScreenTitle } from "@/components/app-ui";
import { GuidedCapture } from "@/components/guided-capture";
import { ErrorBanner } from "@/components/form-bits";
import { addDays } from "@/lib/utils";
import type { PhotoView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Take photos" };

export default async function AppCapture({ searchParams }: { searchParams: Promise<{ view?: string; error?: string }> }) {
  const { patient: p } = await requirePatient();
  const sp = await searchParams;
  const s = await db();
  if (!hasConsent(s, p.id, "clinical_record")) redirect("/app/photos");
  const views = homeViews(p.pattern);
  const view = (views.includes(sp.view as PhotoView) ? sp.view : views[0]) as PhotoView;
  const cycleStart = addDays(new Date(), -s.settings.homePhotoIntervalDays).getTime();
  const mine = s.photos.filter((ph) => ph.patientId === p.id && ph.source === "home");
  const done = views.filter((v) => mine.some((ph) => ph.view === v && new Date(ph.takenAt).getTime() > cycleStart));
  // Home photos are aligned to the patient's first home photo of the same view.
  const baseline = mine.filter((ph) => ph.view === view).sort((a, b) => a.takenAt.localeCompare(b.takenAt))[0];

  return (
    <>
      <Link href="/app/photos" className="mb-[8px] inline-block text-[13px] text-accent">← Monthly photos</Link>
      <ScreenTitle title={VIEW_LABEL[view]} subtitle="Line your head up with the outline. Each photo is checked for light and focus before it's sent." />
      <ErrorBanner message={sp.error} />
      <GuidedCapture
        view={view}
        views={views}
        done={done}
        baselinePhotoId={baseline?.id}
        hiddenFields={{}}
        action={savePatientPhoto}
        viewHrefPrefix="/app/photos/capture?view="
        compact
      />
    </>
  );
}
