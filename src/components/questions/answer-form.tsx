"use client";

import { useState } from "react";
import { answerQuestion } from "@/app/actions/questions";
import { Choice } from "@/components/followups/follow-form";
import { SendForm } from "@/components/ui/side-panel";
import { softInput } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

const NEXT = [
  { value: "none", label: "Nothing more" },
  { value: "video", label: "Book a video call" },
  { value: "visit", label: "Come to the clinic" },
];

export function AnswerQuestion({ id, name }: { id: number; name: string }) {
  const [next, setNext] = useState("none");
  return (
    <SendForm action={answerQuestion} hidden={{ id }} submit={`Send to ${name}`} buttonClass="w-full sm:w-fit sm:px-[24px]">
      <label className="block text-[14.5px] font-semibold">
        <span className="mb-[6px] block">Your answer</span>
        <textarea name="answer" rows={4} maxLength={2000} required placeholder="Write it in simple words. The patient reads this in the app." className={cn(softInput, "h-auto py-[10px]")} />
      </label>
      <Choice label="What should the patient do next?" name="nextStep" options={NEXT} value={next} onChange={setNext} />
    </SendForm>
  );
}
