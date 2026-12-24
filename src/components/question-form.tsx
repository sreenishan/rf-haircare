"use client";

import Image from "next/image";
import { startTransition, useActionState, useRef, useState } from "react";
import { submitPatientIntake } from "@/app/actions/app";
import { buttonVariants } from "@/components/ui/button";
import { INTAKE_OPTIONS as O, isNone, WOMEN_ONLY } from "@/lib/constants";
import type { IntakeAnswers, Sex } from "@/lib/types";
import { cn } from "@/lib/utils";

const NEEDED = ["chiefConcern", "onset", "duration"] as const;
type Needed = (typeof NEEDED)[number];
const CROWN = "Thinning at the crown";

/** Where each answer sits on the head, seen from above with the front at the top. */
const AREAS: { name: string; d: string }[] = [
  { name: "Diffuse shedding", d: "M54 460a366 416 0 1 0 732 0a366 416 0 1 0-732 0Z" },
  { name: "Receding hairline", d: "M118 236Q250 52 420 50T722 236Q600 150 420 150T118 236Z" },
  { name: "Widening part", d: "M376 216a44 44 0 0 1 88 0v72a44 44 0 0 1-88 0Z" },
  { name: CROWN, d: "M312 462a108 108 0 1 0 216 0a108 108 0 1 0-216 0Z" },
  { name: "Bald patches", d: "M150 610a66 58 0 1 0 132 0a66 58 0 1 0-132 0ZM570 668a52 46 0 1 0 104 0a52 46 0 1 0-104 0Z" },
];

const box = "block w-full rounded-[12px] border bg-white px-[14px] py-[12px] text-[16px] text-ink placeholder:text-[#5f7671]";

/** The patient's questions: tap the head for where, chips for the rest. The server checks the answers again. */
export function QuestionForm({ initial, sex }: { initial?: IntakeAnswers; sex: Sex }) {
  const [state, send, pending] = useActionState(submitPatientIntake, {});
  const forWomen = (list: string[]) => (sex === "F" ? list : list.filter((x) => !WOMEN_ONLY.includes(x)));
  const [concern, setConcern] = useState(initial?.chiefConcern ?? "");
  const [onset, setOnset] = useState(initial && forWomen(O.onset).includes(initial.onset) ? initial.onset : "");
  const [duration, setDuration] = useState(initial?.duration ?? "");
  const [pattern, setPattern] = useState(initial?.pattern ?? "");
  const [asked, setAsked] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const answered: Record<Needed, boolean> = { chiefConcern: !!concern.trim(), onset: !!onset, duration: !!duration };
  const left = NEEDED.filter((k) => !answered[k]);
  const missing = (k: Needed) => asked && !answered[k];

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (left.length) {
      setAsked(true);
      form.current?.querySelector<HTMLElement>(`[name="${left[0]}"]`)?.focus();
      return;
    }
    const fd = new FormData(e.currentTarget);
    startTransition(() => send(fd));
  }

  return (
    <form ref={form} onSubmit={submit} noValidate>
      <div className="grid gap-[14px] lg:grid-cols-[clamp(320px,29vw,500px)_minmax(0,1fr)] lg:items-start lg:gap-[20px]">
        <Section title="Where do you notice it most?" className="mb-0 text-center lg:mb-0 [@media(min-width:1024px)_and_(min-height:860px)]:sticky [@media(min-width:1024px)_and_(min-height:860px)]:top-[20px]">
          <p className="-mt-[8px] text-balance text-[15px] text-ink-3">Tap the head or a name. The front is at the top.</p>
          <div className="relative mx-auto my-[14px] aspect-[840/900] w-full max-w-[250px] lg:max-w-[min(400px,42vh)]">
            <Image src="/app/head-full.webp" alt="" fill priority sizes="400px" />
            <Image src="/app/head-thin.webp" alt="" fill sizes="400px" className={cn("transition-opacity duration-700", pattern !== CROWN && "opacity-0")} />
            {/* The names below do the same for the keyboard and screen readers. */}
            <svg viewBox="0 0 840 900" aria-hidden className="absolute inset-0 size-full">
              {AREAS.map((a) => (
                <path key={a.name} d={a.d} className={cn("head-area", a.name === "Diffuse shedding" && "head-all", pattern === a.name && "head-on")} onClick={() => setPattern(pattern === a.name ? "" : a.name)}>
                  <title>{a.name}</title>
                </path>
              ))}
            </svg>
          </div>
          <Pick label="Where do you notice it most?" name="pattern" options={O.pattern} value={pattern} onChange={setPattern} optional className="justify-center" />
        </Section>

        <div className="gap-[20px] xl:columns-2">
          <Section title="Your hair">
            <Question label="What worries you most about your hair?" needed htmlFor="q-concern">
              <input id="q-concern" name="chiefConcern" value={concern} onChange={(e) => setConcern(e.target.value)} maxLength={300} placeholder="My hair is falling a lot" aria-required aria-invalid={missing("chiefConcern")} aria-describedby={missing("chiefConcern") ? "q-concern-m" : undefined} className={cn(box, missing("chiefConcern") ? "border-critical" : "border-line-2")} />
              {missing("chiefConcern") && <Missing id="q-concern-m">Please write your answer.</Missing>}
            </Question>
            <Question label="How did it start?" needed>
              <Pick label="How did it start?" name="onset" options={forWomen(O.onset)} value={onset} onChange={setOnset} missing={missing("onset")} />
            </Question>
            <Question label="For how long?" needed>
              <Pick label="For how long?" name="duration" options={O.duration} value={duration} onChange={setDuration} missing={missing("duration")} />
            </Question>
          </Section>

          <Section title="Scalp and hair care">
            <Question label="How does your scalp feel?"><Many label="How does your scalp feel?" name="scalpSymptoms" options={O.scalpSymptoms} initial={initial?.scalpSymptoms} /></Question>
            <Question label="Do you use any of these?"><Many label="Do you use any of these?" name="hairCare" options={O.hairCare} initial={initial?.hairCare} /></Question>
          </Section>

          <Section title="Your health">
            <Question label="Does anyone in your family have hair loss?"><Many label="Does anyone in your family have hair loss?" name="familyHistory" options={O.familyHistory} initial={initial?.familyHistory} /></Question>
            <Question label="Any illness in the last 6 months?"><Many label="Any illness in the last 6 months?" name="recentIllness" options={O.recentIllness} initial={initial?.recentIllness} /></Question>
            {sex === "F" && <Question label="Have you given birth in the last 12 months?"><YesNo label="Have you given birth in the last 12 months?" name="childbirth" initial={initial?.childbirthLast12m} /></Question>}
            <Question label="Have you dieted hard or lost weight quickly?"><YesNo label="Have you dieted hard or lost weight quickly?" name="crashDiet" initial={initial?.crashDiet} /></Question>
            <Question label="Do you have any of these?"><Many label="Do you have any of these?" name="thyroidPcos" options={forWomen(O.thyroidPcos)} initial={initial?.thyroidPcos} /></Question>
          </Section>

          <Section title="More for your doctor">
            <Question label="Which medicines or supplements do you take?" htmlFor="q-meds">
              <input id="q-meds" name="medicines" defaultValue={initial?.medicines} maxLength={500} placeholder="Thyroid tablet, multivitamin" className={cn(box, "border-line-2")} />
            </Question>
            <Question label="Anything else you want your doctor to know?" htmlFor="q-notes">
              <textarea id="q-notes" name="notes" defaultValue={initial?.notes} maxLength={1000} rows={3} className={cn(box, "border-line-2")} />
            </Question>
          </Section>
        </div>
      </div>

      <div className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 -mx-[16px] mt-[16px] flex items-center justify-between gap-[16px] border-t border-[#dbe5e2] bg-[#fff] px-[16px] py-[12px] lg:bottom-0 lg:-mx-[36px] lg:-mb-[48px] lg:mt-[4px] lg:px-[36px]">
        <p role="status" className="text-[15px] leading-[1.35]">
          {state.error ? <span className="font-semibold text-critical">{state.error}</span> : left.length ? <><b className="font-semibold">{left.length} needed</b> <span className="text-ink-3">{left.length > 1 ? "answers" : "answer"} left (marked *)</span></> : <b className="font-semibold">Ready to send</b>}
        </p>
        <button type="submit" disabled={pending} className={buttonVariants({ className: "h-[50px] shrink-0 px-[24px] text-[16px]" })}>{pending ? "Sending…" : "Send to my doctor"}</button>
      </div>
    </form>
  );
}

function Section({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn("mb-[14px] break-inside-avoid rounded-[18px] border border-[#dbe5e2] bg-[#fff] p-[18px] last:mb-0 lg:mb-[20px] lg:p-[22px]", className)}>
      <h2 className="mb-[16px] text-[19px] font-bold leading-[1.3] tracking-[-0.02em]">{title}</h2>
      <div className="space-y-[20px]">{children}</div>
    </section>
  );
}

function Question({ label, needed, htmlFor, children }: { label: string; needed?: boolean; htmlFor?: string; children: React.ReactNode }) {
  const T = htmlFor ? "label" : "p";
  return (
    <div>
      <T htmlFor={htmlFor} className="mb-[10px] block text-[16px] font-semibold leading-[1.35]">{label}{needed && <span className="text-critical">{"\u00a0*"}</span>}</T>
      {children}
    </div>
  );
}

function Missing({ id, children }: { id?: string; children: React.ReactNode }) {
  return <p id={id} role="alert" className="mt-[9px] text-[15px] font-semibold text-critical">{children}</p>;
}

function Chip({ children, ...input }: { children: React.ReactNode } & React.ComponentProps<"input">) {
  return (
    <label className="inline-flex min-h-[46px] cursor-pointer items-center gap-[10px] rounded-[12px] border border-line-2 bg-white px-[13px] py-[7px] text-left text-[15.5px] font-medium leading-[1.3] hover:bg-[#f4faf8] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
      <input {...input} className="size-[19px] shrink-0 accent-[#0f766e] outline-none" />
      {children}
    </label>
  );
}

/** One answer. An optional one is cleared by tapping it again. */
function Pick({ label, name, options, value, onChange, optional, missing, className }: { label: string; name: string; options: (string | { value: string; label: string })[]; value: string; onChange: (v: string) => void; optional?: boolean; missing?: boolean; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} aria-required={!optional} aria-invalid={missing}>
      <div className={cn("flex flex-wrap gap-[9px]", className)}>
        {options.map((x) => {
          const o = typeof x === "string" ? { value: x, label: x } : x;
          return <Chip key={o.value} type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} onClick={() => optional && value === o.value && onChange("")}>{o.label}</Chip>;
        })}
      </div>
      {missing && <Missing>Please choose one.</Missing>}
    </div>
  );
}

function YesNo({ label, name, initial }: { label: string; name: string; initial?: string }) {
  const [v, set] = useState(initial === "yes" || initial === "no" ? initial : "");
  return <Pick label={label} name={name} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} value={v} onChange={set} optional />;
}

/** Any number of answers. "None" clears the others, and any other clears "None". */
function Many({ label, name, options, initial = [] }: { label: string; name: string; options: string[]; initial?: string[] }) {
  // Older answers could hold "None" together with others.
  const [on, set] = useState(() => (initial.some((x) => !isNone(x)) ? initial.filter((x) => !isNone(x)) : initial));
  const toggle = (o: string) => set(on.includes(o) ? on.filter((x) => x !== o) : isNone(o) ? [o] : [...on.filter((x) => !isNone(x)), o]);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-[9px]">
      {options.map((o) => <Chip key={o} type="checkbox" name={name} value={o} checked={on.includes(o)} onChange={() => toggle(o)}>{o}</Chip>)}
    </div>
  );
}
