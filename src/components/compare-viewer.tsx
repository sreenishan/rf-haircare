"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Photo } from "@/lib/types";
import { alignStyle } from "@/components/photo-frame";
import { Label, Select } from "@/components/ui/field";
import { cn, fmtDate } from "@/lib/utils";

type Mode = "side" | "slider" | "sequence";

function Img({ photo, aligned, className, style }: { photo: Photo; aligned: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/api/photos/${photo.id}`}
      alt={`${photo.view} on ${fmtDate(photo.takenAt)}`}
      className={cn("h-full w-full object-cover", className)}
      style={{ ...alignStyle(photo, aligned), ...style }}
      draggable={false}
    />
  );
}

/**
 * Before-and-after for one standard view: side by side, a swipe slider over
 * the same frame, or the whole sequence played in order. Alignment can be
 * switched off to show the raw photos.
 */
export function CompareViewer({
  photos,
  initialA,
  initialB,
  patientId,
  releaseAction,
  reportHref,
}: {
  photos: Photo[];
  initialA: number;
  initialB: number;
  patientId: number;
  /** Doctors only: releases the chosen pair to the patient app. */
  releaseAction?: (fd: FormData) => void | Promise<void>;
  /** Doctors and owners: printable progress report for the chosen pair. */
  reportHref?: string;
}) {
  const [mode, setMode] = useState<Mode>("side");
  const [aligned, setAligned] = useState(true);
  const [aId, setA] = useState(initialA);
  const [bId, setB] = useState(initialB);
  const [split, setSplit] = useState(50);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const a = photos.find((p) => p.id === aId) ?? photos[0];
  const b = photos.find((p) => p.id === bId) ?? photos[photos.length - 1];

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setFrame((f) => (f + 1) % photos.length), 900);
    return () => clearInterval(t);
  }, [playing, photos.length]);

  const option = (p: Photo) => `${fmtDate(p.takenAt)} · ${p.source === "home" ? "Home" : "Clinic"}`;

  return (
    <div>
      <div className="mb-[14px] flex flex-wrap items-end gap-[12px]">
        <div className="min-w-[200px]">
          <Label htmlFor="cmp-a">Before</Label>
          <Select id="cmp-a" value={a.id} onChange={(e) => setA(Number(e.target.value))}>
            {photos.map((p) => <option key={p.id} value={p.id}>{option(p)}</option>)}
          </Select>
        </div>
        <div className="min-w-[200px]">
          <Label htmlFor="cmp-b">After</Label>
          <Select id="cmp-b" value={b.id} onChange={(e) => setB(Number(e.target.value))}>
            {photos.map((p) => <option key={p.id} value={p.id}>{option(p)}</option>)}
          </Select>
        </div>
        <div className="flex rounded-[8px] border border-line-2 p-[2px]" role="radiogroup" aria-label="Comparison mode">
          {([["side", "Side by side"], ["slider", "Slider"], ["sequence", "Sequence"]] as const).map(([m, l]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn("h-[30px] rounded-[6px] px-[10px] text-[12.5px]", mode === m ? "bg-accent text-white" : "text-ink-2 hover:bg-surface-2")}
            >
              {l}
            </button>
          ))}
        </div>
        <label className="flex h-[36px] items-center gap-[8px] text-[13px] text-ink-2">
          <input type="checkbox" checked={aligned} onChange={(e) => setAligned(e.target.checked)} className="h-[15px] w-[15px] accent-[#0f766e]" />
          Match the first photo
        </label>
      </div>

      {mode === "side" && (
        <div className="grid gap-[12px] sm:grid-cols-2">
          {[a, b].map((p, i) => (
            <figure key={`${p.id}-${i}`}>
              <div className="aspect-[4/3] overflow-hidden rounded-[10px] border border-line bg-surface-2">
                <Img photo={p} aligned={aligned} />
              </div>
              <figcaption className="mt-[6px] text-[12.5px] text-ink-2">
                <span className="font-medium">{i === 0 ? "Before" : "After"}</span> · {option(p)}
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {mode === "slider" && (
        <div>
          <div className="relative mx-auto aspect-[4/3] max-w-[820px] select-none overflow-hidden rounded-[10px] border border-line bg-surface-2">
            <Img photo={b} aligned={aligned} className="absolute inset-0" />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              <Img photo={a} aligned={aligned} />
            </div>
            <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.2)]" style={{ left: `${split}%` }} />
            <span className="absolute left-[8px] top-[8px] rounded-[5px] bg-white/90 px-[6px] py-[2px] text-[11px] font-medium">Before</span>
            <span className="absolute right-[8px] top-[8px] rounded-[5px] bg-white/90 px-[6px] py-[2px] text-[11px] font-medium">After</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            onChange={(e) => setSplit(Number(e.target.value))}
            aria-label="Slide between before and after"
            className="mx-auto mt-[10px] block w-full max-w-[820px] accent-[#0f766e]"
          />
        </div>
      )}

      {mode === "sequence" && (
        <div>
          <div className="relative mx-auto aspect-[4/3] max-w-[820px] overflow-hidden rounded-[10px] border border-line bg-surface-2">
            <Img photo={photos[frame]} aligned={aligned} />
            <span className="absolute left-[8px] top-[8px] rounded-[5px] bg-white/90 px-[6px] py-[2px] text-[11px] font-medium">
              {frame + 1} / {photos.length} · {option(photos[frame])}
            </span>
          </div>
          <div className="mx-auto mt-[10px] flex max-w-[820px] items-center gap-[10px]">
            <button
              type="button"
              onClick={() => setPlaying((x) => !x)}
              aria-label={playing ? "Pause" : "Play"}
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[8px] border border-line-2 text-ink-2 hover:bg-surface-2"
            >
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <input
              type="range"
              min={0}
              max={photos.length - 1}
              value={frame}
              onChange={(e) => { setPlaying(false); setFrame(Number(e.target.value)); }}
              aria-label="Photo in sequence"
              className="w-full accent-[#0f766e]"
            />
          </div>
        </div>
      )}

      {(releaseAction || reportHref) && (
        <div className="mt-[20px] grid gap-[16px] border-t border-line pt-[18px] lg:grid-cols-[1fr_auto]">
          {releaseAction ? (
            <form action={releaseAction} className="space-y-[8px]">
              <input type="hidden" name="patientId" value={patientId} />
              <input type="hidden" name="view" value={a.view} />
              <input type="hidden" name="before" value={a.id} />
              <input type="hidden" name="after" value={b.id} />
              <Label htmlFor="rel-note" required>Share these two photos in the patient app, with a note</Label>
              <textarea
                id="rel-note"
                name="note"
                required
                minLength={10}
                maxLength={600}
                placeholder="Explain what the patient is seeing, in plain words. For example: coverage at the crown is better than at your first visit."
                className="min-h-[80px] w-full rounded-[10px] border border-transparent bg-surface px-[12px] py-[8px] shadow-[var(--shadow-inset)] text-[13.5px] outline-none focus:border-accent focus:ring-[3px] focus:ring-accent/15"
              />
              <div className="flex flex-wrap items-center gap-[10px]">
                <button type="submit" disabled={a.id === b.id} className="h-[36px] rounded-[8px] bg-accent px-[14px] text-[13px] font-medium text-white hover:bg-accent-hover disabled:opacity-50">
                  Share with the patient
                </button>
                <span className="text-[12px] text-ink-3">The patient sees only what you share, with your note.</span>
              </div>
            </form>
          ) : <div />}
          {reportHref && (
            <a href={`${reportHref}&a=${a.id}&b=${b.id}`} className="inline-flex h-[36px] items-center self-end rounded-[8px] border border-line-2 bg-white px-[14px] text-[13px] font-medium text-ink hover:bg-surface-3">
              Export progress report
            </a>
          )}
        </div>
      )}
    </div>
  );
}
