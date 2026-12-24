"use client";

import { useId, useState } from "react";
import { softPrimary, softQuiet } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

/** One patient: who and why, the journey line, and a button that opens the rest below. */
export function FollowRow({ name, info, line, action, strong, startOpen, children }: { name: string; info: React.ReactNode; line: React.ReactNode; action: string; strong: boolean; startOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  const id = useId();
  return (
    <li className="border-t border-[#eddfbc]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-[16px] gap-y-[12px] px-[15px] py-[15px] sm:px-[20px] lg:grid-cols-[230px_minmax(0,1fr)_122px] lg:gap-x-[24px]">
        <div className="min-w-0">{info}</div>
        <div className="min-w-0 max-lg:order-last max-lg:col-span-2">{line}</div>
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${open ? "Close" : action}: ${name}`} onClick={() => setOpen(!open)} className={cn(strong && !open ? softPrimary : softQuiet, "lg:w-full")}>{open ? "Close" : action}</button>
      </div>
      <div id={id} hidden={!open} className="border-t border-[#eddfbc] bg-[#fffaf0] px-[15px] py-[18px] sm:px-[20px]">{open && children}</div>
    </li>
  );
}
