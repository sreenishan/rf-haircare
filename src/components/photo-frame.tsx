import type { Photo } from "@/lib/types";
import { VIEW_LABEL } from "@/lib/constants";
import { cn, fmtDate } from "@/lib/utils";

/** CSS transform that maps a photo onto its baseline (scale, rotate, shift). */
export function alignStyle(photo: Photo, aligned: boolean): React.CSSProperties | undefined {
  const a = photo.alignment;
  if (!aligned || !a) return undefined;
  return { transform: `scale(${a.scale}) rotate(${a.rotation}deg) translate(${a.dx}%, ${a.dy}%)` };
}

/**
 * One standard-view photo in a 4:3 frame. Aligned by default, so photos of the
 * same view taken on different days line up like for like.
 */
export function PhotoFrame({
  photo,
  aligned = true,
  caption = true,
  className,
}: {
  photo: Photo;
  aligned?: boolean;
  caption?: boolean;
  className?: string;
}) {
  return (
    <figure className={cn("min-w-0", className)}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[10px] border border-line bg-surface-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/photos/${photo.id}`}
          alt={`${VIEW_LABEL[photo.view]}, ${fmtDate(photo.takenAt)}`}
          loading="lazy"
          className="h-full w-full object-cover"
          style={alignStyle(photo, aligned)}
        />
        <span className="absolute left-[8px] top-[8px] rounded-[5px] bg-white/90 px-[6px] py-[2px] text-[11px] font-medium text-ink-2">
          {photo.source === "home" ? "Home" : "Clinic"}
        </span>
      </div>
      {caption && (
        <figcaption className="mt-[6px] flex items-center justify-between gap-[8px] text-[12px] text-ink-3">
          <span className="truncate font-medium text-ink-2">{VIEW_LABEL[photo.view]}</span>
          <span className="tnum">{fmtDate(photo.takenAt)}</span>
        </figcaption>
      )}
    </figure>
  );
}
