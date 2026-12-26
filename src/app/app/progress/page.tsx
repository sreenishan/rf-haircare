import Link from "next/link";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { VIEW_LABEL } from "@/lib/constants";
import { Card, ScreenTitle } from "@/components/app-ui";
import { CompareViewer } from "@/components/compare-viewer";
import { daysBetween, fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progress" };

/** Only comparisons the doctor has released, each with the doctor's own note. */
export default async function AppProgress() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const releases = s.releases.filter((r) => r.patientId === p.id).sort((a, b) => b.releasedAt.localeCompare(a.releasedAt));
  return (
    <>
      <ScreenTitle title="Your progress" subtitle="Photos your doctor has reviewed and shared with you, lined up so the comparison is fair." />
      {releases.length === 0 ? (
        <Card>
          <p className="text-[14px] font-medium">Nothing shared yet</p>
          <p className="mt-[4px] text-[13px] leading-[19px] text-ink-2">
            Hair treatment takes three to six months to show. Your doctor will share before-and-after photos at a review, with a note on what they see.
          </p>
          <Link href="/app/expect" className="mt-[8px] inline-block text-[13px] font-medium text-accent">What to expect</Link>
        </Card>
      ) : (
        <div className="space-y-[14px]">
          {releases.map((r) => {
            const b = s.photos.find((x) => x.id === r.beforePhotoId);
            const a = s.photos.find((x) => x.id === r.afterPhotoId);
            if (!a || !b) return null;
            const doctor = s.users.find((u) => u.id === r.releasedBy);
            return (
              <Card key={r.id}>
                <div className="mb-[10px]">
                  <p className="text-[15px] font-semibold">{VIEW_LABEL[r.view]}</p>
                  <p className="text-[12.5px] text-ink-3">{fmtDate(b.takenAt)} to {fmtDate(a.takenAt)} · {daysBetween(b.takenAt, a.takenAt)} days</p>
                </div>
                <CompareViewer photos={[b, a]} initialA={b.id} initialB={a.id} patientId={p.id} />
                <div className="mt-[12px] rounded-[12px] bg-surface px-[12px] py-[10px] shadow-[var(--shadow-inset-sm)]">
                  <p className="text-[13.5px] leading-[20px] text-ink">&ldquo;{r.note}&rdquo;</p>
                  <p className="mt-[4px] text-[12px] text-ink-3">{doctor?.name}, {fmtDate(r.releasedAt)}</p>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
