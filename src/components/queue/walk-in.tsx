"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { addWalkIn, type WalkInState } from "@/app/actions/queue";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { SoftField, softInput, softPrimary } from "@/components/ui/soft";

/** Puts someone who came without a booking in the queue. */
type Clinics = { id: number; name: string }[];
type Doctors = { id: number; name: string; clinicIds: number[] }[];
export function WalkIn({ clinics, doctors, doctorId, className }: { clinics: Clinics; doctors: Doctors; doctorId?: number; className?: string }) {
  return (
    <SidePanel title="Someone came without a booking" note="They join the queue now." button={<><UserPlus className="size-[18px]" aria-hidden /> Add to the queue</>} className={className ?? softPrimary}>
      <WalkInForm clinics={clinics} doctors={doctors} doctorId={doctorId} />
    </SidePanel>
  );
}

const choice = "flex cursor-pointer items-center gap-[11px] rounded-[12px] border border-[#d2c8a8] px-[13px] py-[11px] text-[15px] has-[:checked]:border-accent has-[:checked]:bg-[#f9ebca] has-[:checked]:ring-1 has-[:checked]:ring-accent";

function WalkInForm({ clinics, doctors, doctorId }: { clinics: Clinics; doctors: Doctors; doctorId?: number }) {
  const [clinicId, setClinic] = useState(clinics.length === 1 ? clinics[0].id : 0);
  const here = doctors.filter((d) => d.clinicIds.includes(clinicId));
  const [matches, setMatches] = useState<WalkInState["matches"]>();
  return (
    <SendForm
      action={async (_prev, fd) => {
        const result = await addWalkIn({}, fd);
        if (!result.done) setMatches(result.matches);
        return result;
      }}
      submit="Add to the queue"
      buttonClass="h-[52px]"
    >
      {clinics.length > 1 && (
        <label className="block text-[14.5px] font-semibold">
          <span className="mb-[6px] block">Clinic</span>
          <select name="clinicId" required value={clinicId || ""} onChange={(e) => { setClinic(Number(e.target.value)); setMatches(undefined); }} className={softInput}>
            <option value="" disabled>Choose</option>
            {clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      <SoftField label="Full name" name="name" required minLength={2} maxLength={80} autoComplete="off" />
      <SoftField label="Mobile number" name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" title="10 digits" maxLength={10} autoComplete="off" onChange={() => setMatches(undefined)} />
      {matches && (
        <fieldset className="rounded-[14px] bg-[#fff6df] p-[14px]">
          <legend className="sr-only">Who came?</legend>
          <p role="status" className="mb-[10px] font-semibold">This number is already in your records. Who came?</p>
          <div className="grid gap-[8px]">
            {matches.map((m) => (
              <label key={m.id} className={choice}>
                <input type="radio" name="who" value={m.id} required className="size-[17px] accent-[#164734]" />
                <span><b className="block font-semibold">{m.name}</b><span className="text-[14px] text-[#2f5242]">{m.uhid}</span></span>
              </label>
            ))}
            <label className={choice}>
              <input type="radio" name="who" value="new" required className="size-[17px] accent-[#164734]" />
              <span className="font-semibold">Someone new, same number</span>
            </label>
          </div>
        </fieldset>
      )}
      <SoftField label="Reason (optional)" name="reason" maxLength={300} autoComplete="off" />
      <label className="block text-[14.5px] font-semibold">
        <span className="mb-[6px] block">Doctor</span>
        <select key={clinicId} name="doctorId" defaultValue={here.some((d) => d.id === doctorId) ? doctorId : ""} className={softInput}>
          <option value="">Any doctor</option>
          {here.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
    </SendForm>
  );
}
