"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, ImageUp, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import type { PhotoAlignment, PhotoQuality, PhotoView } from "@/lib/types";
import { HOME_VIEW, VIEW_GUIDE, VIEW_LABEL } from "@/lib/constants";
import { QUALITY_LIMITS, alignToBaseline, checkQuality, loadImage, toJpeg } from "@/lib/photo-analysis";
import { ViewOutline } from "@/components/view-outline";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Result = {
  dataUrl: string;
  quality: PhotoQuality;
  alignment?: PhotoAlignment;
  framingWarning: boolean;
};

/**
 * Guided standard-photo capture. Live camera with the view's outline and a
 * distance guide, or a file upload when there is no camera. Every photo goes
 * through the quality check; unusable photos are blocked and must be retaken.
 * When a baseline of the view exists, the photo is aligned to it before saving.
 */
export function GuidedCapture({
  view,
  views,
  done,
  baselinePhotoId,
  hiddenFields,
  action,
  viewHrefPrefix,
  compact = false,
}: {
  view: PhotoView;
  views: PhotoView[];
  done: PhotoView[];
  baselinePhotoId?: number;
  hiddenFields: Record<string, string>;
  action: (fd: FormData) => void | Promise<void>;
  /** Links to the other views: prefix + view key. */
  viewHrefPrefix: string;
  compact?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<"idle" | "starting" | "live" | "unavailable">("idle");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);
  useEffect(() => {
    setResult(null);
    setError(null);
  }, [view]);

  async function startCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("unavailable");
      return;
    }
    setCamera("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamera("live");
    } catch {
      setCamera("unavailable");
      setError("The camera could not be opened. Allow camera access, or upload a photo instead.");
    }
  }

  async function analyse(src: CanvasImageSource, w: number, h: number) {
    setBusy(true);
    try {
      const quality = checkQuality(src, w, h);
      let alignment: PhotoAlignment | undefined;
      if (baselinePhotoId && view !== "trichoscopy") {
        try {
          const base = await loadImage(`/api/photos/${baselinePhotoId}`);
          alignment = alignToBaseline(src, w, h, base, base.naturalWidth || 800, base.naturalHeight || 600);
        } catch {
          alignment = undefined;
        }
      }
      const framingWarning = !!alignment && alignment.score < QUALITY_LIMITS.minAlignScore;
      setResult({ dataUrl: toJpeg(src, w, h), quality, alignment, framingWarning });
    } finally {
      setBusy(false);
    }
  }

  async function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    stop();
    setCamera("idle");
    await analyse(c, c.width, c.height);
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) && !f.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    if (f.size > 25 * 1024 * 1024) {
      setError("That file is larger than 25 MB.");
      return;
    }
    const url = URL.createObjectURL(f);
    try {
      const img = await loadImage(url);
      await analyse(img, img.naturalWidth, img.naturalHeight);
    } catch {
      setError("That image could not be read. Try a JPEG or PNG.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const idx = views.indexOf(view);
  // Patients get plain words; the clinic keeps the clinical names and the figures.
  const label = (v: PhotoView) => (compact && HOME_VIEW[v]?.label) || VIEW_LABEL[v];
  const guide = (compact && HOME_VIEW[view]?.guide) || VIEW_GUIDE[view];

  return (
    <div className={cn("grid gap-[20px] lg:grid-cols-[minmax(0,1fr)_320px]", compact && "max-w-[1100px]")}>
      <div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[12px] bg-[#0f1d2b]">
          {result ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.dataUrl} alt="Captured photo" className="h-full w-full object-cover" />
          ) : (
            <>
              <video ref={videoRef} playsInline muted className={cn("h-full w-full object-cover", camera !== "live" && "hidden")} />
              {camera !== "live" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-[12px] px-[16px] text-center text-white/85">
                  <p className="max-w-[360px] text-[13.5px] leading-[20px]">{compact ? "Line your head up with the outline." : guide}</p>
                  <div className="flex flex-wrap justify-center gap-[8px]">
                    {view !== "trichoscopy" && (
                      <Button type="button" onClick={startCamera} disabled={camera === "starting"}>
                        <Camera size={16} /> {camera === "starting" ? "Opening camera…" : "Open camera"}
                      </Button>
                    )}
                    <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
                      <ImageUp size={16} /> Upload photo
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
          {!result && view !== "trichoscopy" && <ViewOutline view={view} className={cn("pointer-events-none absolute inset-0 h-full w-full", camera !== "live" && "opacity-25")} />}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-[#0f1d2b]/60 text-[13.5px] text-white">Checking the photo…</div>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />

        {camera === "live" && !result && (
          <div className="mt-[12px] flex flex-wrap items-center justify-between gap-[8px]">
            <p className="text-[12.5px] text-ink-3">Line the head up with the outline and keep the corner marks at the frame edge.</p>
            <div className="flex gap-[8px]">
              <Button type="button" variant="ghost" onClick={() => { stop(); setCamera("idle"); }}>Cancel</Button>
              <Button type="button" onClick={capture}><Camera size={16} /> Capture</Button>
            </div>
          </div>
        )}
        {error && <p role="alert" className="mt-[10px] text-[13px] text-critical">{error}</p>}

        {result && (
          <div className="mt-[14px] rounded-[12px] border border-line bg-white p-[16px]">
            <div className="flex items-center gap-[8px]">
              {result.quality.passed ? <CheckCircle2 size={18} className="text-ok" /> : <XCircle size={18} className="text-critical" />}
              <p className="text-[14px] font-semibold text-ink">{result.quality.passed ? compact ? "The photo is clear" : "Quality check passed" : compact ? "Please take it again" : "Retake needed: this photo can't be used"}</p>
            </div>
            {!compact && <dl className="mt-[10px] grid grid-cols-2 gap-[8px] text-[12.5px] sm:grid-cols-4">
              <Metric label="Light" value={`${result.quality.brightness}`} ok={result.quality.brightness >= QUALITY_LIMITS.minBrightness && result.quality.brightness <= QUALITY_LIMITS.maxBrightness} />
              <Metric label="Sharpness" value={`${result.quality.sharpness}`} ok={result.quality.sharpness >= QUALITY_LIMITS.minSharpness} />
              <Metric label="Resolution" value={`${result.quality.width}×${result.quality.height}`} ok={Math.min(result.quality.width, result.quality.height) >= QUALITY_LIMITS.minSide} />
              <Metric label="Match to baseline" value={result.alignment ? `${Math.round(result.alignment.score * 100)}%` : "No baseline"} ok={!result.framingWarning} />
            </dl>}
            {result.quality.issues.length > 0 && (
              <ul className="mt-[10px] list-disc space-y-[2px] pl-[18px] text-[13px] text-critical">
                {result.quality.issues.map((i) => <li key={i}>{i}</li>)}
              </ul>
            )}
            {result.quality.passed && result.framingWarning && (
              <p className="mt-[10px] flex items-start gap-[6px] text-[13px] text-warn">
                <TriangleAlert size={15} className="mt-[2px] shrink-0" /> {compact ? "This one looks different from your first photo. Try again with the outline if you can." : "The angle or framing differs from the baseline. A retake following the outline gives a fairer comparison."}
              </p>
            )}
            {!compact && result.alignment && result.quality.passed && (
              <p className="mt-[8px] text-[12px] text-ink-3">
                Alignment to baseline: shift {result.alignment.dx}%, {result.alignment.dy}% · tilt {result.alignment.rotation}° · zoom ×{result.alignment.scale}
              </p>
            )}
            <form action={action} onSubmit={() => setSaving(true)} className="mt-[14px] flex flex-wrap justify-end gap-[8px]">
              {Object.entries(hiddenFields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <input type="hidden" name="view" value={view} />
              <input type="hidden" name="image" value={result.dataUrl} />
              <input type="hidden" name="quality" value={JSON.stringify(result.quality)} />
              {result.alignment && <input type="hidden" name="alignment" value={JSON.stringify(result.alignment)} />}
              <Button type="button" variant="secondary" onClick={() => setResult(null)}>
                <RefreshCw size={15} /> Retake
              </Button>
              <Button type="submit" disabled={!result.quality.passed || saving}>
                {compact ? (saving ? "Sending…" : "Send to my doctor") : saving ? "Saving…" : "Save photo"}
              </Button>
            </form>
          </div>
        )}
      </div>

      <aside>
        <p className="microlabel mb-[8px]">{compact ? `Photo ${idx + 1} of ${views.length}` : <>Standard views {idx >= 0 ? `· ${idx + 1} of ${views.length}` : ""}</>}</p>
        <ol className="space-y-[6px]">
          {views.map((v) => {
            const isDone = done.includes(v);
            return (
              <li key={v}>
                <a
                  href={`${viewHrefPrefix}${v}`}
                  aria-current={v === view ? "step" : undefined}
                  className={cn(
                    "flex items-center justify-between rounded-[8px] border px-[12px] py-[9px] text-[13px]",
                    v === view ? "border-accent bg-accent-soft font-semibold text-accent" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink"
                  )}
                >
                  {label(v)}
                  {isDone && <CheckCircle2 size={15} className="text-ok" aria-label="Taken" />}
                </a>
              </li>
            );
          })}
        </ol>
        {!compact && <p className="mt-[12px] text-[12px] leading-[18px] text-ink-3">{guide}</p>}
      </aside>
    </div>
  );
}

function Metric({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className={cn("rounded-[8px] border px-[10px] py-[6px]", ok ? "border-ok-border bg-ok-soft/60" : "border-warn-border bg-warn-soft/60")}>
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="font-medium text-ink tnum">{value}</dd>
    </div>
  );
}
