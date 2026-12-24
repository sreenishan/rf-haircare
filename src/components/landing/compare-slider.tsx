"use client";

import { useEffect, useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

type Picture = { src: string; alt: string; label: string };

/**
 * Two pictures of the same view with a line to drag between them. The line
 * glides on its own while on screen, until someone takes hold of it.
 */
export function CompareSlider({ before, after }: { before: Picture; after: Picture }) {
  const [pos, setPos] = useState(50);
  const root = useRef<HTMLDivElement>(null);
  const touched = useRef(false);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = 0;
    let time = 0;
    const glide = (now: number) => {
      if (touched.current) return;
      if (last) time += Math.min(now - last, 100);
      last = now;
      setPos(50 + 32 * Math.sin(time / 1500));
      frame = requestAnimationFrame(glide);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        cancelAnimationFrame(frame);
        last = 0;
        if (e.isIntersecting && !touched.current) frame = requestAnimationFrame(glide);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
    };
  }, []);

  const hold = () => {
    touched.current = true;
  };

  return (
    <div ref={root} className="relative aspect-[4/3] select-none overflow-hidden rounded-[20px] bg-[#164734]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after.src} alt={after.alt} width={1600} height={1200} loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={before.src} alt={before.alt} width={1600} height={1200} loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />

      {/* A label leaves when its side is nearly closed, so the line never cuts through it. */}
      <span className={cn("absolute left-[10px] top-[10px] rounded-full bg-[#164734]/90 px-[12px] py-[6px] text-[14px] font-semibold text-white transition-opacity duration-200 lg:left-[14px] lg:top-[14px] lg:px-[16px] lg:py-[8px] lg:text-[17px]", pos < 30 && "opacity-0")}>{before.label}</span>
      <span className={cn("absolute right-[10px] top-[10px] rounded-full bg-[#5df2a3] px-[12px] py-[6px] text-[14px] font-semibold text-[#0b281c] transition-opacity duration-200 lg:right-[14px] lg:top-[14px] lg:px-[16px] lg:py-[8px] lg:text-[17px]", pos > 70 && "opacity-0")}>{after.label}</span>

      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={pos}
        onPointerDown={hold}
        onKeyDown={hold}
        onFocus={hold}
        onChange={(e) => {
          hold();
          setPos(Number(e.target.value));
        }}
        aria-label={`Compare ${before.label} with ${after.label}`}
        aria-valuetext={`${Math.round(pos)}% ${before.label}, ${Math.round(100 - pos)}% ${after.label}`}
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
      />
      {/* The handle stops short of the edges, so it is never cut off. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white shadow-[0_0_10px_rgb(22_71_52/0.55)]" style={{ left: `${pos}%` }} />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 flex size-[52px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#5df2a3] text-[#0b281c] shadow-[0_4px_18px_rgb(22_71_52/0.5)] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white"
        style={{ left: `clamp(30px, ${pos}%, calc(100% - 30px))` }}
      >
        <MoveHorizontal className="size-[24px]" />
      </div>
    </div>
  );
}
