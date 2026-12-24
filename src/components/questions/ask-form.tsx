"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { askDoctor } from "@/app/actions/questions";
import { softInput, softPrimary, softQuiet } from "@/components/ui/soft";
import { checkQuality, loadImage } from "@/lib/photo-analysis";
import { cn } from "@/lib/utils";
import type { FormResult } from "@/components/ui/side-panel";

type Shot = { url: string; file: Blob; unclear: boolean };

/** Makes a phone photo small enough to send. Drawing it again also drops the place and time stored inside it. */
async function shrink(f: File, maxBytes: number): Promise<Shot> {
  const src = URL.createObjectURL(f);
  try {
    const img = await loadImage(src);
    const c = document.createElement("canvas");
    for (const [side, quality] of [[1800, 0.85], [1600, 0.78], [1280, 0.72], [1000, 0.6]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const file = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
      if (file && file.size <= maxBytes) return { url: URL.createObjectURL(file), file, unclear: !checkQuality(img, img.naturalWidth, img.naturalHeight).passed };
    }
    throw new Error("too large");
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** What it is about, a few words, and up to four photos. */
export function AskForm({ topics, max, maxBytes, needsConsent, doctor, phone }: { topics: { value: string; label: string }[]; max: number; maxBytes: number; needsConsent: boolean; doctor: string; phone: string }) {
  const [topic, setTopic] = useState<string>();
  const [shots, setShots] = useState<Shot[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const [state, send, pending] = useActionState(async (prev: FormResult, fd: FormData) => {
    try {
      const r = await askDoctor(prev, fd);
      if (r.done) {
        form.current?.reset();
        setShots([]);
        setTopic(undefined);
      }
      return r;
    } catch {
      return { error: "No connection. Check your internet and send again." };
    }
  }, {});

  async function add(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    setProblem(picked.length > max - shots.length ? `Only ${max} photos can be sent.` : "");
    setBusy(true);
    for (const f of picked.slice(0, max - shots.length)) {
      try {
        const s = await shrink(f, maxBytes);
        urls.current.push(s.url);
        setShots((old) => [...old, s]);
      } catch {
        setProblem("One photo could not be opened. Try another one.");
      }
    }
    setBusy(false);
  }

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        shots.forEach((s, i) => fd.append("photo", s.file, `${i + 1}.jpg`));
        startTransition(() => send(fd));
      }}
      className="grid gap-[20px]"
    >
      <fieldset>
        <legend className="mb-[8px] text-[15.5px] font-semibold">What is it about?</legend>
        <div className="flex flex-wrap gap-[8px]">
          {topics.map((t) => (
            <label key={t.value} className={cn("inline-flex min-h-[44px] cursor-pointer items-center rounded-[12px] border px-[14px] py-[8px] text-[15px] font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent", topic === t.value ? "border-accent bg-accent text-white" : "border-[#d2c8a8] bg-[#fff] text-accent hover:bg-[#fff4da]")}>
              <input type="radio" name="topic" value={t.value} checked={topic === t.value} onChange={() => setTopic(t.value)} className="sr-only" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-[15.5px] font-semibold">
        <span className="mb-[8px] block">Tell your doctor</span>
        <textarea name="body" rows={4} maxLength={1000} required placeholder="Since when, where on the head, and what changed" className={cn(softInput, "h-auto py-[11px]")} />
      </label>
      <div>
        <p className="mb-[8px] text-[15.5px] font-semibold">Photos <span className="font-normal text-ink-2">({shots.length} of {max})</span></p>
        {shots.length > 0 && (
          <ul className="mb-[10px] grid grid-cols-2 gap-[10px] sm:grid-cols-4">
            {shots.map((s, i) => (
              <li key={s.url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt={`Photo ${i + 1}`} className="aspect-square w-full rounded-[13px] border border-[#eddfbc] object-cover" />
                <button type="button" onClick={() => setShots((old) => old.filter((x) => x !== s))} aria-label={`Remove photo ${i + 1}`} className="absolute right-[6px] top-[6px] grid size-[36px] place-items-center rounded-full bg-[#0c291d]/80 text-white hover:bg-[#0c291d]"><X size={18} /></button>
                {s.unclear && <p className="mt-[5px] text-[13.5px] font-semibold leading-[1.35] text-[#7d4205]">Dark or not sharp. A new one helps your doctor.</p>}
              </li>
            ))}
          </ul>
        )}
        {shots.length < max && (
          <div className="flex flex-wrap gap-[8px]">
            <button type="button" disabled={busy} onClick={() => camera.current?.click()} className={softQuiet}><Camera size={19} aria-hidden /> {busy ? "Opening…" : "Take a photo"}</button>
            <button type="button" disabled={busy} onClick={() => gallery.current?.click()} className={softQuiet}><ImagePlus size={19} aria-hidden /> Choose from phone</button>
          </div>
        )}
        <input ref={camera} type="file" accept="image/*" capture="environment" onChange={add} className="hidden" aria-hidden tabIndex={-1} />
        <input ref={gallery} type="file" accept="image/*" multiple onChange={add} className="hidden" aria-hidden tabIndex={-1} />
        {problem && <p role="alert" className="mt-[8px] text-[14.5px] font-medium text-[#b42323]">{problem}</p>}
        <p className="mt-[8px] text-[14px] leading-[1.5] text-ink-2">Use daylight and dry hair. Take one photo close, and one that shows the whole area.</p>
      </div>
      {needsConsent && (
        <label className="flex cursor-pointer items-start gap-[11px] rounded-[13px] bg-[#fff1d0] p-[14px] text-[15px] leading-[1.5]">
          <input type="checkbox" name="consent" required className="mt-[3px] size-[19px] shrink-0 accent-[#164734]" />
          <span>My clinic may keep this and my other photos in my record, and my doctor may look at them. I can stop this any time under My privacy.</span>
        </label>
      )}
      <p className="text-[14.5px] leading-[1.5] text-ink-2">This is not for emergencies. If it is strong or getting worse fast, {phone ? <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-semibold text-accent underline">call the clinic</a> : "call the clinic"} now.</p>
      {state.error && !pending && <p role="alert" className="text-[15px] font-medium text-[#b42323]">{state.error}</p>}
      <button type="submit" disabled={pending || busy || !topic} className={cn(softPrimary, "h-[50px] w-full text-[16px]")}>{pending ? "Sending…" : `Send to ${doctor}`}</button>
    </form>
  );
}
