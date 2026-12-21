"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { seg: "", label: "Overview" },
  { seg: "intake", label: "Intake" },
  { seg: "case-sheet", label: "Case sheet & grading" },
  { seg: "photos", label: "Photos" },
  { seg: "plan", label: "Plan & labs" },
  { seg: "sessions", label: "Sessions & packages" },
  { seg: "reviews", label: "Reviews" },
  { seg: "consents", label: "Consent & privacy" },
];

export function RecordTabs({ patientId }: { patientId: number }) {
  const pathname = usePathname();
  const base = `/patients/${patientId}`;
  const current = pathname.slice(base.length).split("/")[1] ?? "";
  return (
    <nav aria-label="Patient record" className="-mx-[16px] mb-[20px] overflow-x-auto px-[16px] py-[8px] sm:mx-0 sm:px-[4px]">
      <ul className="flex w-max gap-[6px] rounded-[16px] bg-surface p-[6px] shadow-[var(--shadow-inset)]">
        {TABS.map((t) => {
          const active = current === t.seg;
          return (
            <li key={t.seg}>
              <Link
                href={t.seg ? `${base}/${t.seg}` : base}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-[11px] px-[14px] py-[8px] text-[13.5px]",
                  active ? "bg-surface font-medium text-accent shadow-[var(--shadow-raised-sm)]" : "text-ink-2 hover:text-ink"
                )}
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
