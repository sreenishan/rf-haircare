"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The film about hair fall. A picture with a play button comes first, and the browser's own
 * player only after a click: preparing that player makes scrolling stop for a moment.
 */
export function Film({ label, className }: { label: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!open) return;
    video.current?.focus({ preventScroll: true });
    video.current?.play().catch(() => {}); // The player's own button still works.
  }, [open]);

  if (open) {
    return (
      <video ref={video} controls playsInline poster="/landing/hair-fall-film.webp" width={1280} height={720} className={cn("block h-auto w-full", className)} aria-label={label}>
        <source src="/landing/hair-fall-film.mp4" type="video/mp4" />
        <track kind="captions" src="/landing/hair-fall-film.vtt" srcLang="en" label="English" />
      </video>
    );
  }
  return (
    <button type="button" onClick={() => setOpen(true)} aria-label={`Play the film. ${label}`} className={cn("group relative block w-full overflow-hidden", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/landing/hair-fall-film.webp" alt="" width={1280} height={720} loading="lazy" decoding="async" className="block h-auto w-full" />
      <span aria-hidden className="absolute left-1/2 top-1/2 grid size-[76px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#5df2a3] text-[#0b281c] shadow-[0_12px_34px_rgb(4_16_14/0.45)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none">
        <Play className="ml-[4px] size-[32px] fill-current" />
      </span>
    </button>
  );
}
