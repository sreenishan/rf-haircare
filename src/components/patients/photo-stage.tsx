"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera } from "lucide-react";
import type { Patient, Photo } from "@/lib/types";
import { ALL_VIEWS, VIEW_LABEL } from "@/lib/constants";
import { PhotoSlider, PhotoTag, Picture } from "@/components/photo-slider";
import { HeadMap } from "@/components/patients/head-map";
import { cn, daysBetween, fmtDate } from "@/lib/utils";

const later = (from: string, to: string) => {
  const d = daysBetween(from, to);
  if (d <= 0) return "Same day";
  if (d < 14) return `${d} ${d === 1 ? "day" : "days"} later`;
  return `${Math.round(d / 7)} weeks later`;
};

/**
 * The top of the record: the first photo of an area against a later one, with
 * a line to drag. The photos of each area are listed below it.
 */
export function PhotoStage({ patientId, pattern, photos, firstIds, startView, captureHref, children }: {
  patientId: number;
  pattern: Patient["pattern"];
  /** Oldest first. */
  photos: Photo[];
  /** The first photo of each area, which the others are aligned to. */
  firstIds: number[];
  startView?: Photo["view"];
  captureHref?: string;
  children: React.ReactNode;
}) {
  const views = ALL_VIEWS.filter((v) => photos.some((p) => p.view === v));
  const [picked, setView] = useState(startView);
  const [afterId, setAfter] = useState<number>();
  const view = picked && views.includes(picked) ? picked : views[0];
  const mine = photos.filter((p) => p.view === view);
  const first = mine.find((p) => firstIds.includes(p.id)) ?? mine[0];
  const others = mine.filter((p) => p.id !== first?.id);
  const after = others.find((p) => p.id === afterId) ?? others[others.length - 1];

  return (
    <>
      <section className="card-in overflow-hidden rounded-[20px] bg-[#04100e] text-[#e4f1ed] lg:flex">
        <div className="relative aspect-[4/3] w-full shrink-0 select-none overflow-hidden lg:w-[min(62%,calc(min(64vh,680px)*4/3))]">
          {!first ? (
            <div className="grid h-full place-items-center bg-[#e9f0ee] px-[20px] text-center text-[#0d2421]">
              <div className="grid justify-items-center">
                <HeadMap pattern={pattern} className="w-[34%] min-w-[96px] max-w-[190px]" />
                <h2 className="mt-[12px] text-[20px] font-bold tracking-[-0.02em]">No photos yet</h2>
                <p className="mt-[4px] max-w-[360px] text-[15px] text-[#48605b]">Later photos are compared with the ones from the first visit.</p>
              </div>
            </div>
          ) : !after ? (
            <>
              <Picture photo={first} alt={`${VIEW_LABEL[first.view]}, first photo`} />
              <PhotoTag className="left-[12px]">First photo, {fmtDate(first.takenAt)}</PhotoTag>
            </>
          ) : (
            <PhotoSlider key={`${first.id}-${after.view}`} first={first} after={after} firstLabel="First photo" afterLabel={later(first.takenAt, after.takenAt)} />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col bg-[linear-gradient(160deg,#0b2b26,#071a17)] p-[18px] sm:p-[26px]">{children}</div>
      </section>

      {(first || captureHref) && (
        <div className="space-y-[10px]">
          {views.length > 1 && (
            <div role="group" aria-label="Area of the head" className="-mx-[16px] flex gap-[7px] overflow-x-auto px-[16px] sm:mx-0 sm:flex-wrap sm:px-0">
              {views.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={v === view}
                  onClick={() => {
                    setView(v);
                    setAfter(undefined);
                  }}
                  className={cn("h-[40px] shrink-0 rounded-[11px] border px-[13px] text-[14.5px] font-semibold", v === view ? "border-accent bg-accent text-white" : "border-[#dbe5e2] bg-[#fff] hover:bg-[#e3f5ee]")}
                >
                  {VIEW_LABEL[v]} <span className="font-medium opacity-80">{photos.filter((p) => p.view === v).length}</span>
                </button>
              ))}
            </div>
          )}
          <div className="-mx-[4px] flex gap-[10px] overflow-x-auto p-[4px]">
            {others.map((p) => (
              <button key={p.id} type="button" aria-pressed={p.id === after?.id} onClick={() => setAfter(p.id)} className={cn("w-[136px] shrink-0 overflow-hidden rounded-[13px] border border-[#dbe5e2] bg-[#fff] text-left", p.id === after?.id && "shadow-[0_0_0_3px_#0f766e]")}>
                <span className="relative block h-[84px] overflow-hidden bg-[#e9f0ee]"><Picture photo={p} alt="" /></span>
                <span className="block px-[10px] pb-[9px] pt-[7px] text-[14px] font-semibold leading-[18px]">
                  {fmtDate(p.takenAt)}
                  <span className="block font-normal text-[#48605b]">{p.source === "home" ? "From home" : "At the clinic"}</span>
                </span>
              </button>
            ))}
            {captureHref && (
              <Link href={captureHref} className="grid min-h-[84px] w-[136px] shrink-0 place-content-center justify-items-center gap-[7px] rounded-[13px] border border-dashed border-[#8fb3aa] bg-[#fff] text-[14.5px] font-semibold text-accent hover:bg-[#e3f5ee]">
                <Camera className="size-[24px]" aria-hidden /> Take photos
              </Link>
            )}
            {after && (
              <Link href={`/patients/${patientId}/photos/compare?view=${view}&b=${after.id}`} className="ml-[4px] self-center whitespace-nowrap px-[8px] py-[10px] text-[14.5px] font-semibold text-accent hover:underline">
                More ways to compare
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}
