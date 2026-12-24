"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { Hair3D, View } from "./hair-3d";

type Stop = Pick<View, "y" | "turn" | "distance" | "part"> & { name?: string; label?: string; pin?: [number, number, number] };

/** Where the camera goes: the whole model first, then deeper with each box of the form. */
const STOPS: Stop[] = [
  { y: 0.4, turn: 0.25, distance: 10.8 },
  { y: 0.8, turn: 0.2, distance: 8.4, part: "surface", name: "Scalp skin", label: "The surface you can see", pin: [0.95, 1.36, -0.6] },
  { y: -0.1, turn: -0.25, distance: 7.8, part: "gland", name: "Oil gland", label: "Makes the scalp's natural oil", pin: [1.2, -0.1, 0.62] },
  { y: -1.4, turn: 0.2, distance: 7.8, part: "follicle", name: "Follicle", label: "The tunnel around the hair", pin: [0.3, -1.2, 0.16] },
  { y: -2.6, turn: 0.1, distance: 7.8, part: "bulb", name: "Hair bulb", label: "Where new hair is made", pin: [0.3, -2.9, 0.25] },
];

/** Half the width of the model, and the lens of its camera (see hair-3d.ts). */
const HALF_WIDTH = 2.3;
const LENS = 1 / Math.tan(0.36);
const TURN = Math.PI * 2;

/**
 * The turning 3D hair beside the sign-in and sign-up forms. It can be dragged,
 * and it turns and moves down towards the root as the form is filled in.
 * It stays still for people who ask for less motion.
 */
export function AuthBackdrop({ formEnd }: { /** Where the form ends, in pixels from the left, on wide screens. */ formEnd: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [plain, setPlain] = useState(false);
  const swaying = useRef(false);
  const wake = useRef(() => {});

  const play = (on: boolean) => {
    swaying.current = on;
    setPlaying(on);
    wake.current();
  };

  useEffect(() => {
    const holderEl = holder.current!;
    const pinEl = pin.current!;
    const main = holderEl.closest("main")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideQuery = matchMedia("(min-width: 1024px)");
    swaying.current = !calm;
    setPlaying(!calm);

    let model: Hair3D | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let gone = false;
    let onScreen = true;
    let frame = 0;
    let last = 0;
    let clock = 0; // stops while paused
    let stop = 0;
    let turns = 0;
    const at = { y: STOPS[0].y, turn: STOPS[0].turn - (calm ? 0 : TURN), distance: STOPS[0].distance };
    let spin = 0;
    let speed = 0; // radians a millisecond
    let dragX: number | null = null;
    let movedAt = 0;
    let releasedAt = 0;

    const draw = (now: number) => {
      frame = 0;
      if (!model) return;
      const gap = last ? now - last : 100;
      const wide = wideQuery.matches;
      const to = STOPS[wide ? stop : 0];
      const toTurn = to.turn + turns * TURN;
      const moving = Math.abs(toTurn - at.turn) + Math.abs(to.y - at.y) + Math.abs(to.distance - at.distance) > 0.002;
      const returning = Math.abs(spin - Math.round(spin / TURN) * TURN) > 0.002;
      const busy = moving || dragX !== null || Math.abs(speed) > 0.0001;
      // The slow sway needs only 30 pictures a second.
      if (!busy && !returning && gap < 30) return request();
      last = now;
      const dt = Math.min(gap, 60);
      if (swaying.current) clock += dt;
      const ease = calm ? 1 : 1 - Math.exp(-dt / 420);
      at.y += (to.y - at.y) * ease;
      at.turn += (toTurn - at.turn) * ease;
      at.distance += (to.distance - at.distance) * ease;
      if (dragX === null) {
        spin += speed * dt;
        speed *= Math.exp(-dt / 260);
        // Let go of the hair and it turns back to show the cut side.
        if (now - releasedAt > 2500) spin += (Math.round(spin / TURN) * TURN - spin) * (calm ? 1 : 1 - Math.exp(-dt / 450));
      }

      const w = holderEl.clientWidth;
      const h = holderEl.clientHeight;
      // Wide: in the middle of the free space, and small enough to stay in it.
      const free = w - formEnd;
      const fit = (HALF_WIDTH * LENS * h) / free;
      const toScreen = model.draw({
        y: at.y,
        turn: at.turn + spin + Math.sin(clock / 2600) * 0.3,
        tilt: 0.2,
        distance: wide ? Math.max(at.distance, fit) : 9.6,
        offsetX: wide ? ((formEnd + free / 2) / w) * 2 - 1 : 0,
        offsetY: wide ? 0 : 0.3,
        part: to.part,
        seconds: clock / 1000,
      });

      const show = wide && !!to.pin && Math.abs(toTurn - at.turn) < 0.12 && Math.cos(spin) > 0.6;
      pinEl.style.opacity = show ? "1" : "0";
      if (show) {
        const [x, y] = toScreen(to.pin!);
        pinEl.style.transform = `translate(${x}px, ${y}px)`;
        const box = pinEl.lastElementChild as HTMLElement;
        const [name, label] = box.children;
        if (name.textContent !== to.name) {
          name.textContent = to.name!;
          label.textContent = to.label!;
        }
        const flip = x + box.offsetWidth + 32 > w;
        box.style.left = flip ? "auto" : "24px";
        box.style.right = flip ? "24px" : "auto";
      }

      if (busy || returning || swaying.current) request();
      else last = 0;
    };
    const request = () => {
      if (!frame && !gone && onScreen && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const restart = () => {
      last = 0;
      request();
    };
    wake.current = restart;

    const onMove = (e: PointerEvent) => {
      if (dragX === null) return;
      const by = (e.clientX - dragX) / 170;
      spin += by;
      speed = calm ? 0 : Math.max(-0.005, Math.min(0.005, by / Math.max(8, e.timeStamp - movedAt)));
      movedAt = e.timeStamp;
      dragX = e.clientX;
      request();
    };
    const onDown = (e: PointerEvent) => {
      dragX = e.clientX;
      movedAt = e.timeStamp;
      speed = 0;
      holderEl.setPointerCapture(e.pointerId);
    };
    const onUp = () => {
      if (dragX === null) return;
      dragX = null;
      releasedAt = performance.now();
      if (releasedAt - movedAt > 80) speed = 0; // held still before letting go
      request();
    };
    // Each box of the form is one stop on the way down to the root.
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLInputElement;
      if (!el.form || el.tagName !== "INPUT") return;
      const boxes = [...el.form.querySelectorAll<HTMLInputElement>("input:not([type=hidden])")];
      const names = [...new Set(boxes.map((b) => b.name))];
      const next = 1 + Math.round((names.indexOf(el.name) / Math.max(1, names.length - 1)) * (STOPS.length - 2));
      if (next === stop) return;
      if (!calm && swaying.current) turns += next > stop ? 1 : -1;
      stop = next;
      request();
    };

    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      restart();
    });
    watcher.observe(holderEl);
    holderEl.addEventListener("pointerdown", onDown);
    main.addEventListener("focusin", onFocus);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    window.addEventListener("resize", restart);
    document.addEventListener("visibilitychange", restart);

    // The model loads after the form, so signing in never waits for it.
    import("./hair-3d")
      .then(({ createHair3D }) => {
        if (gone) return;
        canvas = document.createElement("canvas");
        canvas.className = "auth-canvas";
        holderEl.prepend(canvas);
        model = createHair3D(canvas);
        if (!model) throw new Error("no 3D");
        canvas.addEventListener("webglcontextlost", () => {
          if (gone) return;
          model = null;
          canvas?.remove();
          pinEl.style.opacity = "0";
          setPlain(true);
        });
        restart();
      })
      .catch(() => {
        canvas?.remove();
        if (!gone) setPlain(true);
      });

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      watcher.disconnect();
      holderEl.removeEventListener("pointerdown", onDown);
      main.removeEventListener("focusin", onFocus);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", restart);
      document.removeEventListener("visibilitychange", restart);
      model?.dispose();
      canvas?.remove();
    };
  }, [formEnd]);

  return (
    <>
      <div ref={holder} aria-hidden className="auth-hair absolute inset-x-0 top-0 -z-10 overflow-hidden lg:fixed lg:bottom-0">
        {plain && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/auth/hair-3d.webp" alt="" className="auth-still" />
        )}
        <div ref={pin} className="pointer-events-none absolute left-0 top-0 z-[1] opacity-0 transition-opacity duration-200">
          <i className="absolute -m-[7px] size-[14px] rounded-full border-2 border-white bg-accent shadow-[0_0_0_7px_rgb(93_242_163/0.28)]" />
          <div className="absolute w-max -translate-y-1/2 rounded-[12px] bg-[#04100e]/90 px-[14px] py-[9px]">
            <b className="block text-[16px] font-semibold leading-[21px]" />
            <span className="block text-[14px] leading-[19px] text-white/85" />
          </div>
        </div>
      </div>
      {!plain && (
        <div className="fixed bottom-[24px] right-[24px] hidden items-center gap-[12px] lg:flex">
          <p className="pointer-events-none rounded-[10px] bg-[#04100e]/70 px-[13px] py-[7px] text-[15px] text-white/90">Drag the hair to turn it</p>
          <button
            type="button"
            onClick={() => play(!playing)}
            aria-label={playing ? "Stop the hair moving" : "Let the hair move"}
            className="flex size-[44px] items-center justify-center rounded-full border border-white/25 bg-[#04100e]/70 text-white hover:bg-[#04100e]"
          >
            {playing ? <Pause className="size-[17px]" aria-hidden /> : <Play className="size-[17px]" aria-hidden />}
          </button>
        </div>
      )}
    </>
  );
}
