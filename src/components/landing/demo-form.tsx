"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
import { requestDemo, type DemoField, type DemoState } from "@/app/actions/demo";
import { cn } from "@/lib/utils";

const box = "w-full rounded-[12px] border border-[#567864] bg-[#fffaec] px-[14px] text-[16px] text-[#0c291e] focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent/25 aria-[invalid=true]:border-[#b42318]";

export function DemoForm() {
  const [state, action, pending] = useActionState<DemoState, FormData>(requestDemo, {});
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);

  // Take people to the first thing to fix, or to the confirmation.
  useEffect(() => {
    if (state.sent) done.current?.focus();
    else form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  if (state.sent) {
    return (
      <div ref={done} tabIndex={-1} role="status" className="flex min-h-[320px] flex-col justify-center rounded-[22px] bg-[#fdefce] p-[28px] text-[#0c291e] outline-none sm:p-[40px]">
        <CheckCircle2 className="size-[40px] text-accent" aria-hidden />
        <h3 className="mt-[16px] text-[28px] font-bold tracking-[-0.03em]">Thank you. We have your request.</h3>
        <p className="mt-[8px] text-[17px] leading-[27px] text-[#204c3a]">We&rsquo;ll call the number you gave to arrange a time.</p>
      </div>
    );
  }

  const field = (name: DemoField, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => {
    const error = state.errors?.[name];
    return (
      <div className={cn(wide && "sm:col-span-2")}>
        <label htmlFor={`demo-${name}`} className="mb-[6px] block text-[15px] font-semibold">
          {label} {!props.required && <span className="font-normal text-[#204c3a]">(optional)</span>}
        </label>
        <input id={`demo-${name}`} name={name} defaultValue={state.values?.[name]} aria-invalid={Boolean(error)} aria-describedby={error ? `demo-${name}-error` : undefined} className={cn(box, "h-[50px]")} {...props} />
        {error && <p id={`demo-${name}-error`} className="mt-[5px] text-[14px] font-medium text-[#b42318]">{error}</p>}
      </div>
    );
  };

  return (
    <form ref={form} action={action} noValidate className="grid gap-[18px] rounded-[22px] bg-[#fdefce] p-[20px] text-[#0c291e] sm:grid-cols-2 sm:p-[32px]">
      {field("name", "Your name", { required: true, autoComplete: "name", maxLength: 80 })}
      {field("clinic", "Clinic name", { required: true, autoComplete: "organization", maxLength: 120 })}
      {field("mobile", "Mobile number", { required: true, type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 20 })}
      {field("email", "Email", { type: "email", autoComplete: "email", maxLength: 120 })}
      {field("city", "City", { autoComplete: "address-level2", maxLength: 80 }, true)}
      <div className="sm:col-span-2">
        <label htmlFor="demo-message" className="mb-[6px] block text-[15px] font-semibold">
          What would you like to see? <span className="font-normal text-[#204c3a]">(optional)</span>
        </label>
        <textarea id="demo-message" name="message" rows={3} maxLength={1000} defaultValue={state.values?.message} aria-describedby="demo-message-hint" className={cn(box, "block py-[12px]")} />
        <p id="demo-message-hint" className="mt-[5px] text-[14px] text-[#204c3a]">Please don&rsquo;t include patient details.</p>
      </div>
      <div aria-hidden className="absolute left-[-9999px]">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {state.problem && <p role="alert" className="text-[15px] font-medium text-[#b42318] sm:col-span-2">{state.problem}</p>}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="h-[54px] w-full rounded-[14px] bg-[#103829] px-[28px] text-[16px] font-semibold text-white hover:bg-[#133e2d] active:scale-[0.98] disabled:opacity-70 sm:w-auto">
          {pending ? "Sending…" : "Request a demo"}
        </button>
        <p className="mt-[12px] text-[14px] leading-[21px] text-[#204c3a]">We use these details only to reply to your request.</p>
      </div>
    </form>
  );
}
