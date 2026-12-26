"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/**
 * Two flowing locks of 3D hair, the same as on the home page. On wide screens they are at the
 * left of the form and move away from the mouse, on phones they lie dark behind it. They stand
 * still for people who ask for less motion, and browsers without 3D get a picture.
 */
export function AuthBackdrop({ formWidth }: { /** The form with its margins, in pixels, on wide screens. */ formWidth: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "picture">("loading");
  const [playing, setPlaying] = useState(false);
  const moving = useRef(false);
  const wake = useRef(() => {});

  const play = (on: boolean) => {
    moving.current = on;
    setPlaying(on);
    wake.current();
  };

  useEffect(() => {
    const cv = canvas.current!;
    let hair: import("../landing/backdrop-gl").Backdrop | null = null;
    let gone = false, frame = 0, last = 0;
    let clock = 0; // seconds; stops while paused
    let mouse: [number, number] = [99, 99], aim: [number, number] = [99, 99];
    moving.current = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlaying(moving.current);

    const draw = (now: number) => {
      frame = 0;
      if (!hair || document.hidden) return;
      const gap = last ? now - last : 0;
      // About 60 pictures a second are enough, also on faster screens.
      if (last && gap < 12) return request();
      last = now;
      if (moving.current) clock += Math.min(gap, 60) / 1000;
      if (mouse[0] > 50) mouse = aim;
      mouse = [mouse[0] + (aim[0] - mouse[0]) * 0.1, mouse[1] + (aim[1] - mouse[1]) * 0.1];
      const ok = hair.paint({ width: cv.clientWidth, height: cv.clientHeight, scale: Math.min(1.5, devicePixelRatio || 1), time: clock, page: 0.62 + clock / 26, light: 1.25, mouse });
      if (!ok) return;
      if (moving.current) request();
      else last = 0;
    };
    const request = () => {
      if (!frame && hair) frame = requestAnimationFrame(draw);
    };
    const restart = () => {
      last = 0;
      request();
    };
    wake.current = restart;

    // The form comes first: the 3D code loads after the page is ready.
    const start = setTimeout(async () => {
      try {
        const { createBackdrop } = await import("../landing/backdrop-gl");
        const made = await createBackdrop(cv);
        if (gone) return;
        if (!made) return setState("picture");
        hair = made;
        restart();
        setState("ready");
      } catch {
        if (!gone) setState("picture");
      }
    }, 60);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !moving.current) return;
      const w = cv.clientWidth, h = cv.clientHeight;
      aim = [((e.clientX / w) * 2 - 1) * 2.2727 * (w / h), (1 - (e.clientY / h) * 2) * 2.2727];
    };
    const onLost = () => {
      hair = null;
      if (!gone) setState("picture");
    };
    const sizer = new ResizeObserver(restart);
    sizer.observe(cv);
    cv.addEventListener("webglcontextlost", onLost);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", restart);
    return () => {
      gone = true;
      hair = null;
      clearTimeout(start);
      cancelAnimationFrame(frame);
      sizer.disconnect();
      cv.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="auth-hair" data-state={state} style={{ "--form-width": `${formWidth}px` } as React.CSSProperties}>
        <canvas ref={canvas} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {state === "picture" && <img src="/auth/flowing-hair.webp" alt="" />}
      </div>
      {state === "ready" && (
        <button
          type="button"
          onClick={() => play(!playing)}
          aria-label={playing ? "Stop the picture moving" : "Let the picture move"}
          className="fixed bottom-[24px] left-[24px] hidden size-[44px] items-center justify-center rounded-full border border-white/25 bg-[#071d16]/70 text-white hover:bg-[#164734] lg:flex"
        >
          {playing ? <Pause className="size-[17px]" aria-hidden /> : <Play className="size-[17px]" aria-hidden />}
        </button>
      )}
    </>
  );
}
