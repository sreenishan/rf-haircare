import { CardTitle, Card } from "@/components/app-ui";
import { PhotoSlider } from "@/components/photo-slider";
import type { Photo, ProgressRelease } from "@/lib/types";
import { fmtDate } from "@/lib/utils";

/** Two photos the doctor chose to share, with the doctor's own note. */
export function ReleaseCard({ title, release, before, after, doctor }: { title: string; release: ProgressRelease; before: Photo; after: Photo; doctor?: string }) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <div className="relative aspect-[4/3] select-none overflow-hidden rounded-[14px] bg-[#164734]">
        <PhotoSlider first={before} after={after} firstLabel={fmtDate(before.takenAt)} afterLabel={fmtDate(after.takenAt)} />
      </div>
      <p className="mt-[14px] text-[16px] leading-[1.5]">&ldquo;{release.note}&rdquo;</p>
      <p className="mt-[5px] text-[14.5px] text-ink-3">{[doctor, fmtDate(release.releasedAt)].filter(Boolean).join(", ")}</p>
    </Card>
  );
}
