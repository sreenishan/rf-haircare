"use client";

import { useState } from "react";
import { CalendarOff } from "lucide-react";
import { addLeave } from "@/app/actions/leave";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { SoftField, softInput, softPrimary } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

const KINDS = [
  { key: "days", title: "Whole days", text: "Away for one day or more" },
  { key: "part", title: "Part of a day", text: "Away for some hours" },
  { key: "extra", title: "Extra day in", text: "Comes in on a usual day off" },
] as const;

export function MarkAway({ doctorId, name, today, clinics, hasDaysOff }: { doctorId: number; name: string; today: string; clinics: { id: number; name: string }[]; hasDaysOff: boolean }) {
  return (
    <SidePanel title="Mark a day" note={`${name}. Patients and staff can't book a time that is marked as away.`} className={softPrimary} button={<><CalendarOff className="size-[18px]" aria-hidden /> Mark a day</>}>
      <LeaveForm doctorId={doctorId} today={today} clinics={clinics} hasDaysOff={hasDaysOff} />
    </SidePanel>
  );
}

function LeaveForm({ doctorId, today, clinics, hasDaysOff }: { doctorId: number; today: string; clinics: { id: number; name: string }[]; hasDaysOff: boolean }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["key"]>("days");
  const [from, setFrom] = useState(today);
  const kinds = KINDS.filter((k) => k.key !== "extra" || hasDaysOff);
  return (
    <SendForm action={addLeave} hidden={{ doctorId }} submit="Save">
      <fieldset className="grid gap-[8px]">
        <legend className="mb-[6px] text-[14.5px] font-semibold">What do you want to mark?</legend>
        {kinds.map((k) => (
          <label key={k.key} className="flex cursor-pointer items-center gap-[12px] rounded-[12px] border border-[#d2c8a8] px-[13px] py-[11px] has-[:checked]:border-accent has-[:checked]:bg-[#f9ebca] has-[:checked]:ring-1 has-[:checked]:ring-accent">
            <input type="radio" name="kind" value={k.key} checked={kind === k.key} onChange={() => setKind(k.key)} className="size-[17px] accent-[#164734]" />
            <span><b className="block font-semibold">{k.title}</b><span className="text-[14px] text-[#2f5242]">{k.text}</span></span>
          </label>
        ))}
      </fieldset>
      <div className={cn("grid gap-[12px]", kind === "days" && "grid-cols-2")}>
        <SoftField label={kind === "days" ? "First day" : "Day"} name="from" type="date" required min={today} value={from} onChange={(e) => setFrom(e.target.value)} />
        {kind === "days" && <SoftField key={from} label="Last day" name="to" type="date" required min={from || today} defaultValue={from} />}
      </div>
      {kind !== "days" && (
        <div className="grid grid-cols-2 gap-[12px]">
          <SoftField label={kind === "part" ? "Away from" : "In from"} name="fromTime" type="time" step={900} required={kind === "part"} hint={kind === "extra" ? "Leave both empty for the whole day." : undefined} />
          <SoftField label="Until" name="toTime" type="time" step={900} required={kind === "part"} />
        </div>
      )}
      {kind === "extra" && clinics.length > 1 && (
        <label className="block text-[14.5px] font-semibold">
          <span className="mb-[6px] block">Clinic</span>
          <select name="clinicId" required className={softInput}>{clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
      )}
      <SoftField label="Note for the team (optional)" name="note" maxLength={120} autoComplete="off" hint="Patients never see this." />
    </SendForm>
  );
}
