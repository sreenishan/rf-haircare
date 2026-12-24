"use client";

import { useState } from "react";
import { MoveHorizontal } from "lucide-react";
import type { Photo } from "@/lib/types";
import { VIEW_LABEL } from "@/lib/constants";
import { alignStyle } from "@/components/photo-frame";
import { cn, fmtDate } from "@/lib/utils";

export function Picture({ photo, alt }: { photo: Photo; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/photos/${photo.id}`} alt={alt} draggable={false} className="absolute inset-0 size-full object-cover" style={alignStyle(photo, true)} />;
}

export function PhotoTag({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={cn("pointer-events-none absolute bottom-[12px] rounded-[8px] bg-[#04100e]/85 px-[11px] py-[4px] text-[14px] font-semibold text-white transition-opacity duration-200", className)}>{children}</span>;
}

/** Two photos of the same area with a line to drag between them. Fills its parent, which sets the shape. */
export function PhotoSlider({ first, after, firstLabel, afterLabel }: { first: Photo; after: Photo; firstLabel: string; afterLabel: string }) {
  const [pos, setPos] = useState(50);
  return (
    <>
      <Picture photo={after} alt={`${VIEW_LABEL[after.view]}, ${fmtDate(after.takenAt)}`} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <Picture photo={first} alt={`${VIEW_LABEL[first.view]}, ${fmtDate(first.takenAt)}`} />
      </div>
      <PhotoTag className={cn("left-[12px]", pos < 30 && "opacity-0")}>{firstLabel}</PhotoTag>
      <PhotoTag className={cn("right-[12px]", pos > 70 && "opacity-0")}>{afterLabel}</PhotoTag>
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label="Slide between the first photo and the later one"
        aria-valuetext={`${Math.round(pos)}% first photo`}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-ew-resize touch-pan-y opacity-0"
      />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-[#fff]" style={{ left: `${pos}%` }} />
      <div aria-hidden className="pointer-events-none absolute top-1/2 grid size-[48px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#fff] text-accent shadow-[0_4px_16px_rgb(0_0_0/0.4)] peer-focus-visible:outline-3 peer-focus-visible:outline-[#5df2a3]" style={{ left: `clamp(28px, ${pos}%, calc(100% - 28px))` }}>
        <MoveHorizontal className="size-[22px]" />
      </div>
    </>
  );
}
