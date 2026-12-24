"use client";

import { useState } from "react";
import { softInput } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

/** Days between two sets of home photos: four usual choices, or any number from 7 to 90. */
export function DaysPicker({ value }: { value: number }) {
  const [days, setDays] = useState(String(value));
  return (
    <div className="flex flex-wrap items-center gap-[7px]">
      {[14, 30, 45, 60].map((d) => (
        <button key={d} type="button" aria-pressed={Number(days) === d} onClick={() => setDays(String(d))} className={cn("h-[46px] rounded-[11px] border px-[14px] text-[14.5px] font-semibold", Number(days) === d ? "border-accent bg-accent text-white" : "border-[#b9d0ca] hover:bg-[#e3f5ee]")}>{d} days</button>
      ))}
      <label className="flex items-center gap-[8px] text-[14.5px]">
        <span className="px-[4px]">or</span>
        <input name="homePhotoIntervalDays" type="number" min={7} max={90} required value={days} onChange={(e) => setDays(e.target.value)} aria-label="Days between home photos" className={cn(softInput, "w-[84px]")} />
        days
      </label>
    </div>
  );
}
