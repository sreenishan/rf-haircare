"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Upload } from "lucide-react";
import { softQuiet } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

const W = 760;
const H = 248;

/** Draw a signature with a finger or mouse, or use a photo of one on white paper. */
export function SignaturePad({ current }: { current?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pen = useRef<{ x: number; y: number } | null>(null);
  const [value, setValue] = useState("");
  const [show, setShow] = useState<"saved" | "pad">(current ? "saved" : "pad");
  const [problem, setProblem] = useState("");

  // After saving, the picture on record replaces the drawing.
  useEffect(() => {
    if (!current) return;
    setShow("saved");
    setValue("");
  }, [current]);

  const ctx = () => {
    const c = canvas.current!.getContext("2d", { willReadFrequently: true })!;
    if (!value && !pen.current) wipe(c);
    return c;
  };
  const wipe = (c: CanvasRenderingContext2D) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, W, H);
  };
  const keep = () => setValue(canvas.current!.toDataURL("image/jpeg", 0.9));
  const at = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const line = (to: { x: number; y: number }) => {
    const c = canvas.current!.getContext("2d")!;
    const from = pen.current!;
    Object.assign(c, { strokeStyle: "#0d2f6b", lineWidth: 5, lineCap: "round", lineJoin: "round" });
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
    pen.current = to;
  };

  const usePhoto = async (file?: File) => {
    if (!file) return;
    setProblem("");
    try {
      const img = await createImageBitmap(file);
      const c = ctx();
      wipe(c);
      const k = Math.min((W - 24) / img.width, (H - 16) / img.height);
      c.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
      // Paper is never quite white in a photo: anything light becomes white.
      const px = c.getImageData(0, 0, W, H);
      for (let i = 0; i < px.data.length; i += 4) {
        const light = 0.3 * px.data[i] + 0.59 * px.data[i + 1] + 0.11 * px.data[i + 2];
        if (light > 150) px.data[i] = px.data[i + 1] = px.data[i + 2] = 255;
      }
      c.putImageData(px, 0, 0);
      keep();
    } catch {
      setProblem("This file is not a picture the browser can open. Use a JPG or PNG.");
    }
  };

  return (
    <div>
      <p className="mb-[6px] text-[14.5px] font-semibold">Signature</p>
      <input type="hidden" name="signature" value={value} />
      <input type="hidden" name="signatureRemoved" value={current && show === "pad" && !value ? "1" : ""} />
      {show === "saved" && current ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={current} alt="Your signature" className="h-[150px] w-full rounded-[13px] border border-[#d2c8a8] bg-[#fff] object-contain" />
      ) : (
        <div className="relative">
          <canvas
            ref={canvas}
            width={W}
            height={H}
            role="img"
            aria-label={value ? "Your new signature" : "Empty space for your signature"}
            onPointerDown={(e) => {
              ctx();
              e.currentTarget.setPointerCapture(e.pointerId);
              pen.current = at(e);
              line(at(e));
            }}
            onPointerMove={(e) => pen.current && line(at(e))}
            onPointerUp={() => { if (pen.current) keep(); pen.current = null; }}
            onPointerCancel={() => { if (pen.current) keep(); pen.current = null; }}
            className="block w-full cursor-crosshair touch-none rounded-[13px] border border-dashed border-[#8a9a83] bg-[#fff]"
          />
          {!value && <p className="pointer-events-none absolute inset-x-0 bottom-[14px] text-center text-[14px] text-[#2f5242]">Sign here with your finger or mouse</p>}
        </div>
      )}
      <div className="mt-[9px] flex flex-wrap gap-[8px]">
        <button
          type="button"
          className={softQuiet}
          onClick={() => { if (show === "pad" && canvas.current) wipe(canvas.current.getContext("2d")!); setShow("pad"); setValue(""); }}
        >
          <Eraser className="size-[17px]" aria-hidden /> {show === "saved" ? "Sign again" : "Clear"}
        </button>
        <label className={cn(softQuiet, "relative cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent")}>
          <Upload className="size-[17px]" aria-hidden /> Use a photo
          <input type="file" accept="image/png,image/jpeg,image/webp" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; setShow("pad"); requestAnimationFrame(() => void usePhoto(f)); }} />
        </label>
        {show === "pad" && current && <button type="button" className={softQuiet} onClick={() => { setShow("saved"); setValue(""); }}>Keep the old one</button>}
      </div>
      {current && show === "pad" && !value && <p className="mt-[7px] text-[14px] text-[#8f4a06]">Save now to print without a signature.</p>}
      {problem && <p role="alert" className="mt-[7px] text-[14px] font-medium text-[#b42323]">{problem}</p>}
    </div>
  );
}
