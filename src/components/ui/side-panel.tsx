"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { softBtn, softPrimary, softQuiet } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

/** What a form action sends back: what is wrong, or when it was saved. The page then updates in place. */
export type FormResult = { error?: string; done?: number };
export type FormAction = (prev: FormResult, fd: FormData) => Promise<FormResult>;

const ClosePanel = createContext<() => void>(() => {});

/** A button that opens a panel on the right side of the screen. The panel sits outside the list it belongs to: a row that moves would break it. */
export function SidePanel({ title, note, button, className, label, children }: { title: string; note?: React.ReactNode; button: React.ReactNode; className?: string; label?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => setOpen(true)}>{button}</button>
      {open && createPortal(
        <dialog
          ref={dialog}
          aria-label={title}
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()}
          className="side-panel m-0 ml-auto h-dvh max-h-none w-[min(460px,100vw)] max-w-none overflow-y-auto whitespace-normal bg-[#fff] p-0 text-left text-[15px] text-[#0d2421] backdrop:bg-[#04100e]/45"
        >
          <div className="px-[16px] pb-[32px] pt-[20px] sm:px-[24px]">
            <header className="mb-[18px] flex items-start justify-between gap-[12px]">
              <div className="min-w-0">
                <h2 className="text-[24px] font-bold leading-[1.2] tracking-[-0.035em]">{title}</h2>
                {note && <p className="mt-[5px] text-[#48605b]">{note}</p>}
              </div>
              <button type="button" onClick={close} aria-label="Close" className="-mr-[10px] -mt-[8px] flex size-[44px] shrink-0 items-center justify-center rounded-[11px] hover:bg-[#e3f5ee]"><X size={22} /></button>
            </header>
            <ClosePanel.Provider value={close}>{children}</ClosePanel.Provider>
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
}

const TONE = { primary: softPrimary, quiet: softQuiet, danger: cn(softBtn, "bg-[#b42323] text-white hover:bg-[#8f1d1d]") };

/** A form that shows a problem next to its button and keeps what was typed. Closes its panel once saved. */
export function SendForm({ action, hidden = {}, submit, tone = "primary", ready = true, id, className, buttonClass, children }: { action: FormAction; hidden?: Record<string, string | number>; submit: string; tone?: keyof typeof TONE; ready?: boolean; id?: string; className?: string; buttonClass?: string; children?: React.ReactNode }) {
  const close = useContext(ClosePanel);
  // Closed here and not in an effect: the new page may no longer have this form.
  const [state, send, pending] = useActionState(async (prev: FormResult, fd: FormData) => {
    const result = await action(prev, fd);
    if (result.done) close();
    return result;
  }, {});
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => send(fd));
  };
  return (
    <form id={id} onSubmit={onSubmit} className={cn("grid gap-[16px]", className)}>
      {Object.entries(hidden).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {children}
      {state.error && !pending && <p role="alert" className="font-medium text-[#b42323]">{state.error}</p>}
      <button type="submit" disabled={pending || !ready} className={cn(TONE[tone], "h-[48px] text-[15.5px]", buttonClass)}>{pending ? "Saving…" : submit}</button>
    </form>
  );
}
