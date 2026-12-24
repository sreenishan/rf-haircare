import Link from "next/link";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { HOME_VIEW, VIEW_LABEL } from "@/lib/constants";
import { Card, CardTitle, ScreenTitle } from "@/components/app-ui";
import { ReleaseCard } from "@/components/release-card";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progress" };

/** Only comparisons the doctor has released, each with the doctor's own note. */
export default async function AppProgress() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const shared = s.releases
    .filter((r) => r.patientId === p.id)
    .sort((a, b) => b.releasedAt.localeCompare(a.releasedAt))
    .flatMap((r) => {
      const before = s.photos.find((x) => x.id === r.beforePhotoId);
      const after = s.photos.find((x) => x.id === r.afterPhotoId);
      return before && after ? [{ r, before, after }] : [];
    });
  return (
    <>
      <ScreenTitle title="My progress" subtitle={shared.length ? "Photos your doctor has shared with you. Drag the line to compare." : undefined} />
      <div className={cn("grid gap-[14px] lg:gap-[18px]", shared.length ? "lg:grid-cols-2 lg:items-start" : "max-w-[720px]")}>
        {shared.map(({ r, before, after }) => (
          <ReleaseCard key={r.id} title={HOME_VIEW[r.view]?.label ?? VIEW_LABEL[r.view]} release={r} before={before} after={after} doctor={s.users.find((u) => u.id === r.releasedBy)?.name} />
        ))}
        <Card>
          <CardTitle>{shared.length ? "What to expect" : "No photos shared yet"}</CardTitle>
          <p className="text-[15px] leading-[1.5] text-ink-2">Hair treatment takes three to six months to show. At a review, your doctor shares before and after photos here, with a note on what they see.</p>
          <Link href="/app/expect" className="mt-[8px] inline-block py-[4px] text-[15px] font-semibold text-accent hover:underline">Notes from your doctor</Link>
        </Card>
      </div>
    </>
  );
}
