"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const SCREENS = [
  {
    id: "dashboard",
    label: "Dashboard",
    text: "Who is waiting, who comes next and what needs you today, all on one screen.",
    alt: "Clinic dashboard with today's visits, reviews and sessions on a time line, and two patients whose first photos are missing",
  },
  {
    id: "patient",
    label: "Patient record",
    text: "The first photo beside the latest one, with the next review and sessions close by.",
    alt: "Patient record with an illustrated baseline crown photo beside the latest one, 12 weeks later",
  },
  {
    id: "case-sheet",
    label: "Case sheet",
    text: "Every visit signed and dated, with the doctor's grades listed over time.",
    alt: "Case sheets with diagnosis, pull test and scalp findings for two visits, and a history of grades",
  },
];

export function ProductTour() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const screen = SCREENS[active];

  function onKeyDown(e: React.KeyboardEvent) {
    const step = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + SCREENS.length) % SCREENS.length;
    setActive(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:gap-x-[32px]">
      <div role="tablist" aria-label="Product screens" onKeyDown={onKeyDown} className="grid grid-cols-3 gap-[6px] rounded-[18px] bg-surface p-[6px] shadow-[var(--shadow-inset)] sm:inline-grid xl:grid xl:grid-cols-1 xl:self-start">
        {SCREENS.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`tour-tab-${s.id}`}
            aria-selected={i === active}
            aria-controls="tour-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={cn(
              "min-h-[46px] rounded-[13px] px-[8px] text-[14px] font-semibold sm:px-[24px] sm:text-[15px] xl:min-h-[54px] xl:text-left xl:text-[16px]",
              i === active ? "bg-surface text-accent shadow-[var(--shadow-raised-sm)]" : "text-ink-2 hover:text-ink"
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="tour-panel" aria-labelledby={`tour-tab-${screen.id}`} className="mt-[18px] xl:mt-0">
        <p className="text-[15.5px] leading-[25px] text-ink-2">{screen.text}</p>
        <div className="mt-[18px] rounded-[26px] bg-surface p-[7px] shadow-[var(--shadow-inset-sm)] sm:rounded-[32px]">
          <div className="overflow-hidden rounded-[20px] border border-white/60 shadow-[var(--shadow-card)] sm:rounded-[26px]">
            <picture key={screen.id}>
              <source media="(max-width: 639px)" srcSet={`/landing/${screen.id}-phone.webp`} width={780} height={1280} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/landing/${screen.id}.webp`} alt={screen.alt} width={2160} height={1350} loading="lazy" className="block h-auto w-full" />
            </picture>
          </div>
        </div>
      </div>
      <p className="mt-[14px] text-[13px] xl:col-start-2 text-ink-2">Real screens from a demo clinic. The patients are made up and the photos are illustrations.</p>
    </div>
  );
}
