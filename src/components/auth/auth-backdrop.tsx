"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const GREEN = "93, 242, 163";
const CREAM = "255, 241, 208";
const BROWN = "190, 140, 96";

type Strand = { root: number; length: number; phase: number; width: number; color: string; near: number; lit: boolean };

/** The same strands every time: the numbers come from a fixed start, not from Math.random. */
function makeStrands(count: number): Strand[] {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    const root = i / count + next() * 0.012;
    const length = 0.72 + next() * 0.5;
    const phase = next() * Math.PI * 2;
    const width = 0.7 + next() * next() * 4.2;
    const tone = next();
    const color = tone < 0.24 ? GREEN : tone < 0.62 ? CREAM : BROWN;
    return { root, length, phase, width, color, near: 0.35 + next() * 0.65, lit: i % 19 === 6 };
  }).sort((a, b) => a.near - b.near);
}

/**
 * Flowing hair beside the sign-in and sign-up forms: thin strands that move as if in
 * wind, with small lights running along a few of them. It fades out towards the form.
 * It stays still for people who ask for less motion.
 */
export function AuthBackdrop({ formEnd }: { /** Where the form ends, in pixels from the left, on wide screens. */ formEnd: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);
  const moving = useRef(false);
  const wake = useRef(() => {});

  const play = (on: boolean) => {
    moving.current = on;
    setPlaying(on);
    wake.current();
  };

  useEffect(() => {
    const el = canvas.current!;
    const cx = el.getContext("2d");
    if (!cx) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideQuery = matchMedia("(min-width: 1024px)");
    const strands = makeStrands(150);
    moving.current = !calm;
    setPlaying(!calm);

    let frame = 0;
    let last = 0;
    let clock = 5.4; // seconds; stops while paused
    let onScreen = true;
    let wind = 0;
    let mouse = 0;

    const draw = (now: number) => {
      frame = 0;
      const gap = last ? now - last : 16;
      // About 60 pictures a second is enough, also on faster screens.
      if (gap < 12) return request();
      last = now;
      if (moving.current) {
        clock += Math.min(gap, 60) / 1000;
        wind += (mouse - wind) * (1 - Math.exp(-gap / 320));
      }

      const wide = wideQuery.matches;
      const w = el.clientWidth;
      const h = el.clientHeight;
      const sharp = Math.min(2, devicePixelRatio);
      if (el.width !== Math.round(w * sharp) || el.height !== Math.round(h * sharp)) {
        el.width = Math.round(w * sharp);
        el.height = Math.round(h * sharp);
      }
      cx.setTransform(sharp, 0, 0, sharp, 0, 0);
      cx.clearRect(0, 0, w, h);
      cx.lineCap = "round";

      for (const s of strands) {
        const long = h * s.length * 1.05;
        const gust = Math.sin(clock * 0.55 + s.root * 3.2) * 0.5 + Math.sin(clock * 0.9 + s.root * 7 + s.phase * 0.25) * 0.22 + wind * 0.25;
        const lean = (-0.34 + gust * 0.2) * long * (wide ? 1 : 0.7);
        const x0 = mix(wide ? 0.34 : -0.05, 1.2, s.root) * w;
        const y0 = h * 1.04;
        const x1 = x0 + long * 0.1;
        const y1 = y0 - long * 0.36;
        const x2 = x0 + long * 0.12 + lean * 0.5;
        const y2 = y0 - long * 0.74;
        const x3 = x0 + lean * 1.25 + Math.sin(s.phase) * 24;
        const y3 = y0 - long;

        const paint = cx.createLinearGradient(x0, y0, x3, y3);
        paint.addColorStop(0, `rgba(${s.color}, 0)`);
        paint.addColorStop(0.16, `rgba(${s.color}, ${0.34 * s.near})`);
        paint.addColorStop(0.7, `rgba(${s.color}, ${0.85 * s.near})`);
        paint.addColorStop(1, `rgba(${s.color}, 0)`);
        cx.strokeStyle = paint;
        cx.lineWidth = s.width * (wide ? 1 : 0.7);
        cx.beginPath();
        cx.moveTo(x0, y0);
        cx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
        cx.stroke();

        // A short light that runs from the root to the tip.
        const p = (clock * 0.16 + s.phase) % 1.3;
        if (!s.lit || calm || p >= 1) continue;
        const line = new Path2D();
        for (let n = 0; n <= 12; n++) {
          const u = clamp(p - 0.13 + (n / 12) * 0.13);
          const k = 1 - u;
          line.lineTo(
            k * k * k * x0 + 3 * k * k * u * x1 + 3 * k * u * u * x2 + u * u * u * x3,
            k * k * k * y0 + 3 * k * k * u * y1 + 3 * k * u * u * y2 + u * u * u * y3
          );
        }
        const bright = Math.sin(p * Math.PI);
        for (const [width, alpha, color] of [[16, 0.08, GREEN], [8, 0.16, GREEN], [2.6, 0.95, "214, 255, 232"]] as const) {
          cx.strokeStyle = `rgba(${color}, ${alpha * bright})`;
          cx.lineWidth = width;
          cx.stroke(line);
        }
      }
      if (moving.current) request();
      else last = 0;
    };
    const request = () => {
      if (!frame && onScreen) frame = requestAnimationFrame(draw);
    };
    const restart = () => {
      last = 0;
      request();
    };
    wake.current = restart;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouse = (e.clientX / innerWidth) * 2 - 1;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      restart();
    });
    const sizer = new ResizeObserver(restart);
    watcher.observe(el);
    sizer.observe(el);
    window.addEventListener("pointermove", onMove);
    return () => {
      onScreen = false;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="auth-hair" style={{ "--form-end": `${formEnd}px` } as React.CSSProperties}>
        <canvas ref={canvas} className="auth-canvas" />
      </div>
      <button
        type="button"
        onClick={() => play(!playing)}
        aria-label={playing ? "Stop the hair moving" : "Let the hair move"}
        className="fixed bottom-[24px] right-[24px] hidden size-[44px] items-center justify-center rounded-full border border-white/25 bg-[#164734]/70 text-white hover:bg-[#164734] lg:flex"
      >
        {playing ? <Pause className="size-[17px]" aria-hidden /> : <Play className="size-[17px]" aria-hidden />}
      </button>
    </>
  );
}
