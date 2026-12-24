import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { ALL_VIEWS, VIEW_LABEL } from "@/lib/constants";
import { releaseProgress } from "@/app/actions/clinical";
import { Panel, EmptyState } from "@/components/ui/panel";
import { buttonVariants } from "@/components/ui/button";
import { CompareViewer } from "@/components/compare-viewer";
import { ErrorBanner } from "@/components/form-bits";
import { cn } from "@/lib/utils";
import type { PhotoView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare photos" };

export default async function ComparePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; a?: string; b?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await db();
  const all = s.photos.filter((ph) => ph.patientId === id).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  const present = ALL_VIEWS.filter((v) => all.filter((ph) => ph.view === v).length > 1);
  const view = (present.includes(sp.view as PhotoView) ? sp.view : present[0]) as PhotoView | undefined;
  const photos = all.filter((ph) => ph.view === view);
  const a = photos.find((p) => p.id === Number(sp.a)) ?? photos[0];
  const b = photos.find((p) => p.id === Number(sp.b) && p.id !== a?.id) ?? [...photos].reverse().find((p) => p.source === "clinic" && p.id !== a?.id) ?? photos[photos.length - 1];

  return (
    <Panel
      title="Compare photos"
      actions={<Link href={`/patients/${id}/photos`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Back to all photos</Link>}
    >
      <ErrorBanner message={sp.error} />
      {!view || !a || !b ? (
        <EmptyState title="Nothing to compare yet" message="Comparisons need at least two photos of the same view." />
      ) : (
        <>
          <div className="mb-[16px] flex flex-wrap gap-[6px]">
            {present.map((v) => (
              <Link key={v} href={`/patients/${id}/photos/compare?view=${v}`} className={cn("rounded-[8px] border px-[10px] py-[6px] text-[13px]", v === view ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink")}>
                {VIEW_LABEL[v]}
              </Link>
            ))}
          </div>
          <CompareViewer
            key={view}
            photos={photos}
            initialA={a.id}
            initialB={b.id}
            patientId={id}
            releaseAction={CAN.clinicalWrite.includes(user.role) ? releaseProgress : undefined}
            reportHref={CAN.export.includes(user.role) ? `/patients/${id}/photos/export?view=${view}` : undefined}
          />
        </>
      )}
    </Panel>
  );
}
