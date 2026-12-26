"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { chooseClinic } from "@/app/actions/clinics";

/** Which clinic the pages show. Only for people who work at more than one. */
export function ClinicSwitch({ clinics, current }: { clinics: { id: number; name: string }[]; current?: number }) {
  const form = useRef<HTMLFormElement>(null);
  const pathname = usePathname();
  return (
    <form ref={form} action={chooseClinic} className="min-w-0">
      <input type="hidden" name="path" value={pathname} />
      <select
        key={current ?? 0}
        name="clinicId"
        aria-label="Clinic"
        defaultValue={current ?? 0}
        onChange={() => form.current?.requestSubmit()}
        className="h-[42px] w-full max-w-[280px] cursor-pointer truncate rounded-[11px] border border-white/25 bg-white/10 px-[11px] text-[14.5px] font-semibold text-white lg:border-[#d2c8a8] lg:bg-[#fff] lg:text-[#123b2b] [&>option]:text-[#0c291d]"
      >
        <option value={0}>All clinics</option>
        {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </form>
  );
}
