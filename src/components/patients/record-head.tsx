"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { ErrorBanner } from "@/components/form-bits";

/** The large photo view opens the record; the other tabs keep a short header, so their work starts higher up. */
export function RecordHead({ patientId, stage, bar }: { patientId: number; stage: React.ReactNode; bar: React.ReactNode }) {
  const overview = usePathname() === `/patients/${patientId}`;
  const error = useSearchParams().get("error");
  return overview ? (
    <div className="space-y-[14px]">
      <ErrorBanner message={error ?? undefined} />
      {stage}
    </div>
  ) : (
    bar
  );
}
