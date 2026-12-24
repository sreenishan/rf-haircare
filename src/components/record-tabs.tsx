"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { seg: "", label: "Overview" },
  { seg: "intake", label: "History" },
  { seg: "case-sheet", label: "Examination" },
  { seg: "photos", label: "Photos" },
  { seg: "plan", label: "Treatment" },
  { seg: "sessions", label: "Sessions" },
  { seg: "reviews", label: "Reviews" },
  { seg: "consents", label: "Consent" },
];

export function RecordTabs({ patientId }: { patientId: number }) {
  const pathname = usePathname();
  const base = `/patients/${patientId}`;
  const current = pathname.slice(base.length).split("/")[1] ?? "";
  const list = useRef<HTMLUListElement>(null);

  // On a phone the open tab may sit past the edge.
  useEffect(() => {
    const el = list.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [current]);

  return (
    <nav aria-label="Patient record" className="-mx-[16px] my-[18px] sm:mx-0">
      <ul ref={list} className="relative flex gap-[2px] overflow-x-auto border-b border-[#cfdcd8] px-[16px] sm:px-0">
        {TABS.map((t) => {
          const active = current === t.seg;
          return (
            <li key={t.seg}>
              <Link
                href={t.seg ? `${base}/${t.seg}` : base}
                aria-current={active ? "page" : undefined}
                className={cn("relative block whitespace-nowrap px-[13px] pb-[13px] pt-[11px] text-[14.5px] font-semibold", active ? "text-accent after:absolute after:inset-x-[10px] after:bottom-0 after:h-[3px] after:rounded-full after:bg-accent" : "text-[#48605b] hover:text-[#0d2421]")}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
