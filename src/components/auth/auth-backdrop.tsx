"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { HairRoot } from "./hair-root";

/**
 * One hair with its root in 3D beside the sign-in and sign-up forms. It turns slowly
 * and follows the mouse a little. The form comes first: the 3D code loads after the
 * page is ready. It stands still for people who ask for less motion, and browsers
 * without 3D get a picture of it.
 */
export function AuthBackdrop({ formEnd }: { /** Where the form ends, in pixels from the left, on wide screens. */ formEnd: number }) {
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
    const el = canvas.current!;
    const wide = matchMedia("(min-width: 1024px)");
    let root: HairRoot | null = null;
    let gone = false;
    let frame = 0;
    let last = 0;
    let clock = 0; // seconds; stops while paused
    let onScreen = true;
    let mouse = 0;
    let turn = 0;
    let sharp = Math.min(2, devicePixelRatio);
    let slow = 0;
    let seen = 0;
    moving.current = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlaying(moving.current);

    const draw = (now: number) => {
      frame = 0;
      if (!root) return;
      const gap = last ? now - last : 16;
      // About 60 pictures a second is enough, also on faster screens.
      if (gap < 12) return request();
      last = now;
      if (moving.current) {
        clock += Math.min(gap, 60) / 1000;
        turn += (mouse - turn) * (1 - Math.exp(-gap / 420));
        // A slow computer gets a less sharp picture, but a smooth one.
        if (++seen > 12 && gap < 400) slow = slow * 0.92 + gap * 0.08;
        if (seen > 45 && slow > 34 && sharp > 0.7) {
          sharp = Math.max(0.7, sharp * 0.75);
          seen = 0;
          slow = 0;
        }
      }
      const w = Math.round(el.clientWidth * sharp);
      const h = Math.round(el.clientHeight * sharp);
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      root.draw(clock, turn);
      if (moving.current) request();
      else last = 0;
    };
    const request = () => {
      if (!frame && onScreen && root) frame = requestAnimationFrame(draw);
    };
    const restart = () => {
      last = 0;
      seen = 0;
      request();
    };
    wake.current = restart;

    const place = () => (wide.matches ? { x: 0.52, y: 0.56, size: 1, lean: 0.26 } : { x: 0.68, y: 0.262, size: 0.45, lean: 1 });
    const load = async () => {
      try {
        const { startHairRoot } = await import("./hair-root");
        const made = gone ? null : await startHairRoot(el, !wide.matches, place, () => gone);
        if (gone) return;
        if (!made) return setState("picture");
        root = made;
        restart();
        setState("ready");
      } catch {
        if (!gone) setState("picture");
      }
    };
    const start = setTimeout(load, 60);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouse = (e.clientX / innerWidth) * 2 - 1;
    };
    const onLost = () => {
      root = null;
      if (!gone) setState("picture");
    };
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      restart();
    });
    const sizer = new ResizeObserver(restart);
    watcher.observe(el);
    sizer.observe(el);
    el.addEventListener("webglcontextlost", onLost);
    window.addEventListener("pointermove", onMove);
    return () => {
      gone = true;
      onScreen = false;
      root = null;
      clearTimeout(start);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      el.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="auth-hair" data-state={state} style={{ "--form-end": `${formEnd}px` } as React.CSSProperties}>
        <canvas ref={canvas} className="auth-canvas" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {state === "picture" && <img src="/auth/hair-root.webp" alt="" className="auth-picture" />}
      </div>
      {state === "ready" && (
        <button
          type="button"
          onClick={() => play(!playing)}
          aria-label={playing ? "Stop the picture moving" : "Let the picture move"}
          className="fixed bottom-[24px] right-[24px] hidden size-[44px] items-center justify-center rounded-full border border-white/25 bg-[#164734]/70 text-white hover:bg-[#164734] lg:flex"
        >
          {playing ? <Pause className="size-[17px]" aria-hidden /> : <Play className="size-[17px]" aria-hidden />}
        </button>
      )}
    </>
  );
}
