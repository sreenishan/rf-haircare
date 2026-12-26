"use client";

import { useEffect, useRef } from "react";

/**
 * Two locks of 3D hair behind everything from "Progress you can both see" down. The canvas
 * stays on the screen while the page moves over it. Elements with `data-gap` are the empty
 * places between sections, where the hair is bright; near `data-quiet` it disappears.
 */
export function Backdrop() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current!, cv = canvas.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let painter: import("./backdrop-gl").Backdrop | null = null;
    let gone = false, near = false, frame = 0, last = 0, place = 0;
    let mouse: [number, number] = [99, 99], aim: [number, number] = [99, 99];

    const gaps = [...document.querySelectorAll<HTMLElement>("[data-gap]")];
    const quiets = [...document.querySelectorAll<HTMLElement>("[data-quiet]")];
    /** How much of the screen these elements fill, from 0 to 1. */
    const filled = (list: HTMLElement[], h: number) => list.reduce((sum, e) => {
      const b = e.getBoundingClientRect();
      return sum + Math.max(0, Math.min(h, b.bottom) - Math.max(0, b.top)) / h;
    }, 0);
    let light = 0;

    const draw = (ms: number) => {
      frame = 0;
      if (!near || !painter || document.hidden) return;
      const w = cv.clientWidth, h = cv.clientHeight, top = el.getBoundingClientRect().top;
      // While the page stands still, about 40 pictures a second are enough for the slow movement.
      if (top === place && ms - last < 24) return request();
      place = top;
      last = ms;
      if (mouse[0] > 50) mouse = aim;
      mouse = [mouse[0] + (aim[0] - mouse[0]) * 0.1, mouse[1] + (aim[1] - mouse[1]) * 0.1];
      // Phones have words across the whole width, so the hair stays darker there.
      const want = w < 700 ? 0.2 + filled(gaps, h) * 0.75 : Math.min(1, 0.28 + filled(gaps, h) * 1.05);
      light = light ? light + (want - light) * 0.12 : want;
      const hidden = Math.min(1, filled(quiets, h) * 1.8);
      // It appears only when its upper edge has left the screen, so no edge is ever seen.
      cv.style.opacity = ((1 - hidden) * Math.min(1, Math.max(0, -top / (h * 0.3)))).toFixed(3);
      // Nothing to paint while the other 3D scene fills the screen.
      const ok = hidden === 1 || painter.paint({ width: w, height: h, scale: Math.min(1.25, window.devicePixelRatio || 1), time: calm ? 0 : ms / 1000, page: -top / h, light, mouse });
      if (ok && !calm) request();
    };
    const request = () => {
      if (near && !frame) frame = requestAnimationFrame(draw);
    };
    const onMove = (e: PointerEvent) => {
      if (calm || e.pointerType === "touch") return;
      const w = cv.clientWidth, h = cv.clientHeight;
      aim = [((e.clientX / w) * 2 - 1) * 2.2727 * (w / h), (1 - (e.clientY / h) * 2) * 2.2727];
    };
    const early = window.setTimeout(() => {
      import("./backdrop-gl").then((m) => m.createBackdrop(cv)).then((ready) => {
        if (gone) return;
        painter = ready;
        request();
      }).catch(() => {});
    }, 900);
    const seen = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      request();
    }, { rootMargin: "200px" });
    seen.observe(el);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", request);
    return () => {
      gone = true;
      clearTimeout(early);
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", request);
    };
  }, []);

  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
      <canvas ref={canvas} className="sticky top-0 block h-[100svh] w-full" />
    </div>
  );
}
