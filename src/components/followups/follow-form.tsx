"use client";

import { useState } from "react";
import { saveFollowUp } from "@/app/actions/followups";
import { SendForm } from "@/components/ui/side-panel";
import { SoftField, softInput } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string };

/** Buttons where one can be chosen. */
export function Choice({ label, name, options, value, onChange }: { label: string; name: string; options: Option[]; value?: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-[7px] text-[14.5px] font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-[8px]">
        {options.map((o) => (
          <label key={o.value} className={cn("inline-flex min-h-[42px] cursor-pointer items-center rounded-[11px] border px-[14px] py-[8px] text-[14.5px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent", value === o.value ? "border-accent bg-accent text-white" : "border-[#d2c8a8] bg-[#fff] text-accent hover:bg-[#f9ebca]")}>
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const DOCTOR: Option[] = [
  { value: "no_change", label: "No change needed" },
  { value: "book_visit", label: "Ask staff to book a visit" },
  { value: "doctor_called", label: "I called the patient" },
];
const AGAIN: Option[] = [
  { value: "2h", label: "In 2 hours" },
  { value: "tomorrow", label: "Tomorrow, 10 am" },
  { value: "3d", label: "In 3 days" },
];

/** The result of a call, or the doctor's answer. Only the questions that fit the result are shown. */
export function FollowForm({ patientId, doctor, promise, books, today, causes }: { patientId: number; doctor: boolean; /** What "yes" means for this patient, such as "Will start again". */ promise: string; /** What a booked visit will be. */ books: string; today: string; causes: Option[] }) {
  const [result, setResult] = useState<string>();
  const [cause, setCause] = useState<string>();
  const [again, setAgain] = useState<string>();
  const staff: Option[] = [
    { value: "promised", label: promise },
    { value: "visit", label: "Booked a visit" },
    { value: "no_answer", label: "No answer" },
    { value: "ask_doctor", label: "Ask the doctor" },
  ];
  const spoke = result === "promised" || result === "visit" || result === "ask_doctor";
  const forDoctor = result === "promised" && cause === "side_effect";
  return (
    <SendForm action={saveFollowUp} hidden={{ patientId }} submit="Save" ready={Boolean(result) && !forDoctor} className="max-w-[640px]" buttonClass="sm:w-[180px]">
      <Choice label={doctor ? "Your decision" : "What happened on the call?"} name="result" options={doctor ? DOCTOR : staff} value={result} onChange={setResult} />
      {spoke && <Choice label="Why did it happen?" name="cause" options={causes} value={cause} onChange={setCause} />}
      {forDoctor && <p role="alert" className="rounded-[11px] bg-[#fde8e7] px-[13px] py-[10px] text-[14.5px] font-semibold text-[#a11d1d]">Itching or a side effect is for the doctor. Choose &ldquo;Ask the doctor&rdquo; or &ldquo;Booked a visit&rdquo;.</p>}
      {result === "visit" && (
        <div className="grid gap-[12px] sm:grid-cols-2">
          <SoftField label={`Date of the ${books === "Follow-up visit" ? "follow-up visit" : books}`} name="date" type="date" min={today} required />
          <SoftField label="Time" name="time" type="time" required />
        </div>
      )}
      {result === "no_answer" && <Choice label="When to call again?" name="again" options={AGAIN} value={again} onChange={setAgain} />}
      {result && result !== "no_answer" && (
        <label className="block text-[14.5px] font-semibold">
          <span className="mb-[6px] block">{result === "ask_doctor" ? "Your question for the doctor" : result === "book_visit" ? "What should staff tell the patient?" : "Note (optional)"}</span>
          <textarea name="note" rows={2} maxLength={500} required={result === "ask_doctor"} className={cn(softInput, "h-auto py-[10px]")} />
        </label>
      )}
    </SendForm>
  );
}
