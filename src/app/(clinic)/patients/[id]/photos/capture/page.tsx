import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { ALL_VIEWS, VIEW_LABEL, requiredViews } from "@/lib/constants";
import { baselineStatus, hasConsent } from "@/lib/hair";
import { saveClinicPhoto } from "@/app/actions/photos";
import { Panel } from "@/components/ui/panel";
import { buttonVariants } from "@/components/ui/button";
import { GuidedCapture } from "@/components/guided-capture";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { isoDay } from "@/lib/utils";
import type { PhotoView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Guided photos" };

export default async function CapturePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const standard = requiredViews(p.pattern);
  const views: PhotoView[] = [...standard, ...ALL_VIEWS.filter((v) => !standard.includes(v))];
  const base = baselineStatus(s, p);
  const view = (ALL_VIEWS.includes(sp.view as PhotoView) ? sp.view : base.missing[0] ?? standard[0]) as PhotoView;
  const today = isoDay();
  const takenToday = views.filter((v) => s.photos.some((ph) => ph.patientId === id && ph.view === v && ph.source === "clinic" && isoDay(new Date(ph.takenAt)) === today));
  const baseline = base.have.get(view) ?? s.photos.filter((ph) => ph.patientId === id && ph.view === view && ph.source === "clinic").sort((a, b) => a.takenAt.localeCompare(b.takenAt))[0];

  return (
    <Panel
      title={`Guided photo: ${VIEW_LABEL[view]}`}
      actions={<Link href={`/patients/${id}/photos`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Back to timeline</Link>}
    >
      <ErrorBanner message={sp.error} />
      {!CAN.photos.includes(user.role) ? (
        <Notice tone="warn">Clinic staff and doctors take standard photos.</Notice>
      ) : !hasConsent(s, id, "clinical_record") ? (
        <Notice tone="warn">Clinical-record consent is not on file. Record it on the Consent &amp; privacy tab before taking photos.</Notice>
      ) : (
        <>
          <p className="mb-[14px] text-[13px] text-ink-3">
            {base.complete ? "Baseline set complete. Photos taken today are compared with it automatically." : `Baseline set: ${base.need.length - base.missing.length} of ${base.need.length} views taken.`}{" "}
            Ticks show views taken today.
          </p>
          <GuidedCapture
            view={view}
            views={views}
            done={takenToday}
            baselinePhotoId={baseline?.id}
            hiddenFields={{ patientId: String(id) }}
            action={saveClinicPhoto}
            viewHrefPrefix={`/patients/${id}/photos/capture?view=`}
          />
        </>
      )}
    </Panel>
  );
}
