"use client";

import { useState } from "react";
import { Frown, Meh, Smile } from "lucide-react";
import { sendHairCheck } from "@/app/actions/followups";
import { SendForm } from "@/components/ui/side-panel";
import { softInput } from "@/components/ui/soft";
import { cn } from "@/lib/utils";
import type { HairCheck } from "@/lib/types";

const FEELINGS: { value: HairCheck["feeling"]; label: string; icon: typeof Smile }[] = [
  { value: "better", label: "Better", icon: Smile },
  { value: "same", label: "The same", icon: Meh },
  { value: "worse", label: "Worse", icon: Frown },
];

/** The weekly question in the patient app. "Worse" asks what is wrong and reaches the doctor. */
export function HairCheckForm({ phone }: { phone: string }) {
  const [feeling, setFeeling] = useState<HairCheck["feeling"]>();
  return (
    <SendForm action={sendHairCheck} submit={feeling === "worse" ? "Send to my doctor" : "Send"} ready={Boolean(feeling)} className="gap-[14px]">
      <fieldset>
        <legend className="sr-only">How do your hair and scalp feel this week?</legend>
        <div className="grid grid-cols-3 gap-[8px]">
          {FEELINGS.map(({ value, label, icon: Icon }) => (
            <label key={value} className={cn("flex cursor-pointer flex-col items-center gap-[6px] rounded-[14px] border px-[6px] py-[13px] text-[15px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent", feeling === value ? "border-accent bg-accent text-white" : "border-[#d2c8a8] text-accent hover:bg-[#fff4da]")}>
              <input type="radio" name="feeling" value={value} checked={feeling === value} onChange={() => setFeeling(value)} className="sr-only" />
              <Icon size={27} strokeWidth={1.9} aria-hidden />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {feeling && (
        <label className="block text-[15px] font-semibold">
          <span className="mb-[6px] block">{feeling === "worse" ? "What feels worse?" : "Anything to tell your doctor? (optional)"}</span>
          <textarea name="note" rows={2} maxLength={300} placeholder={feeling === "worse" ? "For example: itching, redness, more hair fall" : ""} className={cn(softInput, "h-auto py-[10px]")} />
        </label>
      )}
      {feeling === "worse" && <p className="text-[14.5px] leading-[1.5] text-ink-2">This is not for emergencies. If it is strong or getting worse fast, {phone ? <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-semibold text-accent underline">call the clinic</a> : "call the clinic"} now.</p>}
    </SendForm>
  );
}
