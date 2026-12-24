"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small photos that open large. Arrow keys move between them. */
export function PhotoGrid({ urls, label, className }: { urls: string[]; label: string; className?: string }) {
  const [at, setAt] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (at !== null && !dialog.current?.open) dialog.current?.showModal();
  }, [at]);
  if (!urls.length) return null;
  const move = (by: number) => setAt((i) => (i === null ? i : (i + by + urls.length) % urls.length));
  const round = "absolute grid size-[46px] place-items-center rounded-full bg-[#0c291d]/80 text-white hover:bg-[#0c291d] focus-visible:outline-[#5df2a3]";
  return (
    <>
      <ul className={cn("grid grid-cols-2 gap-[8px] sm:grid-cols-4", className)}>
        {urls.map((u, i) => (
          <li key={u}>
            <button type="button" onClick={() => setAt(i)} aria-label={`Open photo ${i + 1} of ${urls.length}, ${label}`} className="block w-full overflow-hidden rounded-[13px] border border-[#eddfbc] hover:border-accent">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" loading="lazy" className="aspect-square w-full bg-[#f9ebca] object-cover transition-transform duration-300 hover:scale-[1.04]" />
            </button>
          </li>
        ))}
      </ul>
      {at !== null && (
        <dialog
          ref={dialog}
          aria-label={`Photo ${at + 1} of ${urls.length}, ${label}`}
          onClose={() => setAt(null)}
          onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
          onKeyDown={(e) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); }}
          className="m-auto h-dvh max-h-none w-screen max-w-none bg-transparent p-[12px] backdrop:bg-[#061811]/90 sm:p-[24px]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[at]} alt={`Photo ${at + 1} from ${label}`} className="pointer-events-none h-full w-full object-contain" />
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className={cn(round, "right-[14px] top-[14px]")}><X size={22} /></button>
          {urls.length > 1 && (
            <>
              <button type="button" onClick={() => move(-1)} aria-label="Photo before" className={cn(round, "left-[14px] top-1/2 -translate-y-1/2")}><ChevronLeft size={24} /></button>
              <button type="button" onClick={() => move(1)} aria-label="Next photo" className={cn(round, "right-[14px] top-1/2 -translate-y-1/2")}><ChevronRight size={24} /></button>
              <span className="absolute bottom-[16px] left-1/2 -translate-x-1/2 rounded-full bg-[#0c291d]/80 px-[13px] py-[5px] text-[14px] font-semibold text-white">{at + 1} of {urls.length}</span>
            </>
          )}
        </dialog>
      )}
    </>
  );
}
