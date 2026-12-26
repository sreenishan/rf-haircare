import Link from "next/link";
import { Camera, Columns2 } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { ALL_VIEWS, VIEW_LABEL, requiredViews } from "@/lib/constants";
import { withdrawRelease } from "@/app/actions/clinical";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PhotoFrame } from "@/components/photo-frame";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import type { PhotoView } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PhotosPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; source?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const all = s.photos.filter((ph) => ph.patientId === id).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  const present = ALL_VIEWS.filter((v) => all.some((ph) => ph.view === v));
  const standard = requiredViews(p.pattern);
  const view = (present.includes(sp.view as PhotoView) ? sp.view : present.find((v) => standard.includes(v)) ?? present[0]) as PhotoView | undefined;
  const source = sp.source === "clinic" || sp.source === "home" ? sp.source : "all";
  const list = all.filter((ph) => ph.view === view && (source === "all" || ph.source === source));
  const releases = s.releases.filter((r) => r.patientId === id).sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
  const canClinical = CAN.clinicalWrite.includes(user.role);
  const q = (o: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    const merged = { view, source: source === "all" ? undefined : source, ...o };
    Object.entries(merged).forEach(([k, v]) => v && u.set(k, v));
    return `/patients/${id}/photos?${u}`;
  };

  return (
    <div className="space-y-[20px]">
      <Panel
        title="Photo timeline"
        actions={
          <>
            {view && list.length > 1 && (
              <Link href={`/patients/${id}/photos/compare?view=${view}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                <Columns2 size={15} /> Compare
              </Link>
            )}
            {CAN.photos.includes(user.role) && (
              <Link href={`/patients/${id}/photos/capture`} className={buttonVariants({ size: "sm" })}>
                <Camera size={15} /> Take standard photos
              </Link>
            )}
          </>
        }
      >
        {all.length === 0 ? (
          <EmptyState icon={<Camera />} title="No photos yet" message="Take the standard views at the first visit; home photos from the app join this timeline monthly." />
        ) : (
          <>
            <div className="mb-[16px] flex flex-wrap items-center gap-[6px]" role="tablist" aria-label="View">
              {present.map((v) => (
                <Link
                  key={v}
                  href={q({ view: v })}
                  role="tab"
                  aria-selected={v === view}
                  className={cn(
                    "rounded-[8px] border px-[10px] py-[6px] text-[13px]",
                    v === view ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink"
                  )}
                >
                  {VIEW_LABEL[v]} <span className="text-ink-3">{all.filter((ph) => ph.view === v).length}</span>
                </Link>
              ))}
              <span className="mx-[6px] hidden h-[20px] w-px bg-line sm:block" />
              {(["all", "clinic", "home"] as const).map((x) => (
                <Link key={x} href={q({ source: x === "all" ? undefined : x })} className={cn("rounded-[8px] px-[10px] py-[6px] text-[13px]", x === source ? "bg-surface-2 font-medium text-ink" : "text-ink-3 hover:text-ink")}>
                  {x === "all" ? "Clinic and home" : x === "clinic" ? "Clinic only" : "Home only"}
                </Link>
              ))}
            </div>
            <p className="mb-[12px] text-[12.5px] text-ink-3">
              Every photo is shown aligned to the baseline of its view (shift, tilt and zoom corrected), so the sequence compares like with like.
            </p>
            {list.length === 0 ? (
              <p className="text-[13px] text-ink-3">No photos of this view from that source.</p>
            ) : (
              <ol className="grid grid-cols-2 gap-[14px] md:grid-cols-3 xl:grid-cols-4">
                {list.map((ph, i) => (
                  <li key={ph.id}>
                    <Link href={`/patients/${id}/photos/compare?view=${ph.view}&b=${ph.id}`} className="block rounded-[10px] hover:opacity-90">
                      <PhotoFrame photo={ph} />
                    </Link>
                    <p className="mt-[2px] text-[11.5px] text-ink-3">
                      {i === 0 ? "Baseline · " : ""}by {ph.takenBy}
                      {ph.alignment && i > 0 ? ` · match ${Math.round(ph.alignment.score * 100)}%` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
      </Panel>

      <Panel title="Released to the patient app" bodyClassName="p-0">
        {releases.length === 0 ? (
          <EmptyState title="Nothing released yet" message="The patient sees progress only after the doctor releases a comparison with a note. Use Compare to release one." />
        ) : (
          <ul className="divide-y divide-line">
            {releases.map((r) => {
              const b = s.photos.find((x) => x.id === r.beforePhotoId);
              const a = s.photos.find((x) => x.id === r.afterPhotoId);
              return (
                <li key={r.id} className="grid gap-[16px] px-[20px] py-[16px] md:grid-cols-[320px_1fr]">
                  <div className="grid grid-cols-2 gap-[8px]">
                    {b && <PhotoFrame photo={b} />}
                    {a && <PhotoFrame photo={a} />}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-[8px]">
                      <span className="text-[14px] font-semibold">{VIEW_LABEL[r.view]}</span>
                      <Badge tone="accent">Visible in app</Badge>
                    </div>
                    <p className="mt-[6px] text-[13.5px] leading-[20px] text-ink-2">&ldquo;{r.note}&rdquo;</p>
                    <p className="mt-[6px] text-[12px] text-ink-3">
                      {fmtDate(b?.takenAt)} → {fmtDate(a?.takenAt)} · released {fmtDateTime(r.releasedAt)} by {s.users.find((u) => u.id === r.releasedBy)?.name}
                    </p>
                    {canClinical && (
                      <form action={withdrawRelease} className="mt-[10px]">
                        <input type="hidden" name="patientId" value={id} />
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit" className="text-[12.5px] font-medium text-critical hover:underline">Withdraw from app</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
