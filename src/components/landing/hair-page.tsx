"use client";

import { useEffect, useRef } from "react";
import { HAIR } from "@/components/auth/hair-root";
import type { HairLine, Point, Root } from "./hair-line";

/**
 * The lower half of the home page. One long hair grows out of a 3D root and runs through
 * all sections: it is the border between green and cream, the progress line, the loop
 * around the phone, and at the end it goes around the button. It grows while the page
 * scrolls. The sections mark their places with data-hair="…". Until the 3D is ready, and
 * in browsers without it, a flat brown line takes its place.
 */
type Stop = { at: number; len: number; id?: string };
type Plan = { root: Root; line: Point[]; stops: Stop[]; must: Stop[]; land: string; path: string };
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where the three labels sit on the loop around the phone, as a part of the way around. */
const LABELS = [0.2, 0.5, 0.8];
/** The canvas is this much taller than the screen, above and below, so quick scrolling never shows its edge. */
const SPARE = 0.18;

/** Works out the line of the hair from where the sections are now. All in pixels from the top left of `wrap`. */
function plan(wrap: HTMLElement): Plan | null {
  const zero = wrap.getBoundingClientRect();
  const W = zero.width;
  const H = window.innerHeight;
  const phone = W < 1024;
  const boxes: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const el of wrap.querySelectorAll<HTMLElement>("[data-hair]")) {
    const b = el.getBoundingClientRect();
    if (b.width) boxes[el.dataset.hair!] = { x: b.left - zero.left, y: b.top - zero.top, w: b.width, h: b.height };
  }
  const { root: r, cream, chart, curl, loop, ask, green, button } = boxes;
  if (!r || !cream || !chart || !loop || !green || !button) return null;

  const lean = Math.PI - 0.5;
  const m = Math.sin(lean), k = Math.cos(lean);
  const S = r.h / (phone ? 3.8 : 3.35);
  const root: Root = { px: r.x + r.w * (phone ? 0.46 : 0.52), py: r.y + r.h * (phone ? 0.55 : 0.5), S, lean };
  const MIDDLE = -0.62;
  const raw: [number, number, number][] = [];
  let last = { x: root.px + (m - MIDDLE * m) * S, y: root.py - (k - MIDDLE * k) * S, tx: m, ty: -k, z: 0 };
  raw.push([last.x, last.y, 0]);
  /** A soft bend to a place, arriving in the direction (tx, ty). */
  const to = (x: number, y: number, tx: number, ty: number, pull = 0.4, z = 0) => {
    const l = Math.hypot(tx, ty);
    tx /= l;
    ty /= l;
    const d = Math.hypot(x - last.x, y - last.y) * pull;
    const n = 80;
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const at = (a: number, b: number, c: number, e: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
      raw.push([at(last.x, last.x + last.tx * d, x - tx * d, x), at(last.y, last.y + last.ty * d, y - ty * d, y), mix(last.z, z, t)]);
    }
    last = { x, y, tx, ty, z };
  };
  /** Around and around, against the clock, from the angle `from`. */
  const around = (cx: number, cy: number, rx: number, ry: number, from: number, turns: number, grow = 0) => {
    const z0 = last.z, n = 260;
    for (let i = 1; i <= n; i++) {
      const a = from - (i / n) * turns * Math.PI * 2, q = 1 + (i / n) * grow;
      raw.push([cx + rx * q * Math.cos(a), cy + ry * q * Math.sin(a), z0 + (i / n) * 60]);
    }
    const a = from - turns * Math.PI * 2, tx = rx * Math.sin(a), ty = -ry * Math.cos(a), l = Math.hypot(tx, ty);
    last = { x: raw[raw.length - 1][0], y: raw[raw.length - 1][1], tx: tx / l, ty: ty / l, z: z0 + 60 };
  };
  const marks: { i: number; at: number; id?: string }[] = [];
  const mark = (at: number, id?: string) => marks.push({ i: raw.length - 1, at, id });
  const out = 90;
  const wave = Math.min(H * 0.06, W * 0.05);

  // Off the page on the right, then back and across it: here green ends and cream begins
  to(W + out, r.y + r.h * 0.99, 0.9, 0.3, 0.4);
  to(W + out * 2, (r.y + r.h + cream.y) / 2, 0, 1, 0.35);
  to(W + out, cream.y - wave, -0.9, 0.3, 0.4);
  const c0 = raw.length - 1;
  to(W * 0.5, cream.y + wave * 0.6, -1, 0.03, 0.38);
  to(-out, cream.y - wave * 0.3, -1, -0.24, 0.36);
  const c1 = raw.length - 1;
  mark(r.y - H * 0.55);
  // The progress line
  const P = (x: number, y: number): [number, number] => [chart.x + chart.w * x, chart.y + chart.h * (1 - y)];
  to(-out * 1.7, (cream.y + chart.y + chart.h) / 2, 0, 1);
  to(-out, chart.y + chart.h * 0.9, 1, 0.05);
  mark(chart.y - H * 0.72);
  to(...P(0.12, 0.12), 1, -0.04);
  to(...P(0.49, 0.35), 1, -0.55, 0.42);
  to(...P(0.86, 0.84), 1, -0.42, 0.42);
  mark(chart.y - H * 0.26);
  const edge = Math.min(W - 22, chart.x + chart.w + (phone ? 0 : 20));
  to(edge, chart.y + chart.h * 0.66, 0, 1, 0.5);
  // One curl beside the product heading
  if (curl) {
    const R = Math.min(curl.h * 0.36, curl.w * 0.2), cx = curl.x + curl.w * 0.56, cy = curl.y + curl.h * 0.5;
    to(cx, cy - R, -1, 0, 0.6);
    mark(cy - H * 0.72);
    around(cx, cy, R * 1.25, R, -Math.PI / 2, 1.42, 0.12);
    to(W + out, cy + R * 0.5, 1, -0.1, 0.45);
    mark(cy - H * 0.4);
  } else to(W + out, chart.y + chart.h * 1.2, 0.3, 1);
  // Once around the phone
  const cx = loop.x + loop.w / 2, cy = loop.y + loop.h / 2, rx = loop.w / 2, ry = loop.h / 2;
  to(W + out * 1.6, (last.y + cy - ry) / 2, 0, 1);
  to(W + out, cy - ry - (phone ? 26 : 50), -1, 0.1);
  mark(cy - ry - H * 0.86);
  to(cx, cy - ry, -1, 0, 0.42);
  mark(cy - H * 0.76);
  around(cx, cy, rx, ry, -Math.PI / 2, 1.04);
  mark(cy - H * 0.42, "loop");
  to(-out, cy - ry * 0.72, -1, 0.2, 0.4, 60);
  // One curl under "Questions, answered."
  if (ask) {
    const R = Math.min(ask.w * 0.22, ask.h * 0.3), qx = ask.x + ask.w * 0.46, qy = ask.y + ask.h * 0.5;
    to(-out * 1.6, (last.y + qy) / 2, 0, 1);
    to(-out, qy + R * 0.5, 1, 0.12);
    mark(qy - H * 0.85);
    to(qx, qy + R, 1, 0, 0.45);
    around(qx, qy, R * 1.25, R, Math.PI / 2, 1.5, 0.12);
    mark(qy - H * 0.4);
    to(-out, qy - R * 0.7, -1, 0.1, 0.45);
  }
  // Across again: cream ends, green begins
  to(-out * 1.8, (last.y + green.y) / 2, 0, 1);
  to(-out, green.y + wave * 0.2, 0.9, 0.24);
  const g0 = raw.length - 1;
  to(W * 0.5, green.y + wave * 0.7, 1, -0.05, 0.36);
  to(W + out, green.y - wave * 0.6, 1, -0.24, 0.36);
  const g1 = raw.length - 1;
  mark(green.y - H * 1.1);
  // In from the right, and around the last button
  const bx = button.x + button.w / 2, by = button.y + button.h / 2, ex = button.w * 0.5 + (phone ? 14 : 34), ey = button.h * 0.5 + (phone ? 26 : 32);
  to(W + out * 2, (last.y + by) / 2, 0, 1);
  to(W + out, by - ey * 1.25, -1, 0.04);
  mark(button.y - H * 0.98);
  to(bx, by - ey, -1, 0, 0.42);
  around(bx, by, ex, ey, -Math.PI / 2, 1.12, 0.1);
  mark(Math.min(zero.height - H * 1.01, button.y - H * 0.5));

  // Even steps. The hair gets finer on its way.
  const len = [0];
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
  const all = len[len.length - 1];
  const thin = phone ? 6 : 11;
  const line: Point[] = [];
  for (let s = 0, j = 0; s < all; s += 7) {
    while (j < raw.length - 2 && len[j + 1] < s) j++;
    const t = clamp((s - len[j]) / (len[j + 1] - len[j] || 1));
    const f = clamp(s / (W * 2));
    line.push([mix(raw[j][0], raw[j + 1][0], t), mix(raw[j][1], raw[j + 1][1], t), mix(raw[j][2], raw[j + 1][2], t), mix(HAIR * S, thin, f * f * (3 - 2 * f)) * mix(1, 0.75, s / all)]);
  }
  const L = (i: number) => 1 + len[i] / S;
  const stops: Stop[] = [];
  for (const q of marks) stops.push({ at: Math.max(q.at, (stops[stops.length - 1]?.at ?? -1e9) + 1), len: L(q.i), id: q.id });
  const text = (i: number, j: number) => raw.slice(i, j + 1).filter((_, n) => n % 2 === 0 || n === j - i).map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L");
  return {
    root, line, stops,
    // Where the hair is a border, it must be there before the border comes on screen.
    must: [{ at: cream.y - wave - H * 1.05, len: L(c1) }, { at: green.y - wave - H * 1.05, len: L(g1) }],
    land: `M${text(c0, c1)}L${text(g0, g1)}Z`,
    path: `M${text(0, raw.length - 1)}`,
  };
}

export function HairPage({ children }: { children: React.ReactNode }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const land = useRef<SVGPathElement>(null);
  const flat = useRef<SVGPathElement>(null);

  useEffect(() => {
    const el = wrap.current!;
    const can = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const labels = [...el.querySelectorAll<HTMLElement>("[data-label]")];
    let now3d: HairLine | null = null;
    let now: Plan | null = null;
    let gone = false, near = false, asked = false;
    let frame = 0, last = 0, clock = 0, grow = 1, mouse = 0, turn = 0;
    let sharp = Math.min(devicePixelRatio, innerWidth < 1024 ? 2 : 1.5);
    let slow = 0, seen = 0;

    const build = () => {
      now = plan(el);
      if (!now) return;
      land.current!.setAttribute("d", now.land);
      flat.current!.setAttribute("d", now.path);
      now3d?.setLine(now.line, now.root);
      request();
    };
    const draw = (t: number) => {
      frame = 0;
      if (!now || !now3d) return;
      const gap = last ? t - last : 16;
      // About 60 pictures a second is enough, also on faster screens.
      if (gap < 7) return request();
      last = t;
      const step = Math.min(gap, 60);
      if (!calm) clock += step / 1000;
      turn += (mouse - turn) * (1 - Math.exp(-step / 420));
      const y = -el.getBoundingClientRect().top;
      const vh = innerHeight;

      // How long the hair should be here
      let goal = now.stops[now.stops.length - 1].len;
      if (!calm) {
        const { stops } = now;
        let i = 0;
        while (i < stops.length - 2 && y > stops[i + 1].at) i++;
        goal = i === 0 && y < stops[0].at ? stops[0].len : mix(stops[i].len, stops[i + 1].len, clamp((y - stops[i].at) / (stops[i + 1].at - stops[i].at)));
      }
      grow = calm ? goal : grow + (goal - grow) * (1 - Math.exp(-step / (grow < goal ? 260 : 160)));
      for (const s of now.must) if (y > s.at) grow = Math.max(grow, s.len);

      const spot = now.stops.findIndex((s) => s.id === "loop");
      const way = clamp((grow - now.stops[spot - 1].len) / (now.stops[spot].len - now.stops[spot - 1].len)) * 1.04;
      labels.forEach((label, i) => { label.dataset.on = String(way > LABELS[i]); });

      // A slow computer gets a less sharp picture, but a smooth one.
      if (++seen > 12 && gap < 400) slow = slow * 0.92 + gap * 0.08;
      if (seen > 45 && slow > 34 && sharp > 0.7) { sharp = Math.max(0.7, sharp * 0.75); seen = 0; slow = 0; }
      const tall = Math.round(vh * (1 + SPARE * 2));
      const w = Math.round(el.clientWidth * sharp), h = Math.round(tall * sharp);
      if (can.width !== w || can.height !== h) { can.width = w; can.height = h; can.style.height = `${tall}px`; }
      const top = Math.round(Math.min(y - vh * SPARE, el.clientHeight - tall));
      can.style.transform = `translate3d(0, ${top}px, 0)`;
      now3d.draw(clock, turn, top, grow, w / el.clientWidth);
      if (!calm) request();
      else last = 0;
    };
    function request() {
      if (!frame && near && now3d) frame = requestAnimationFrame(draw);
    }
    const restart = () => { last = 0; seen = 0; request(); };
    const load = async () => {
      asked = true;
      try {
        const { startHairLine } = await import("./hair-line");
        const made = gone ? null : await startHairLine(can, innerWidth < 1024, () => gone);
        if (gone || !made) return;
        now3d = made;
        build();
        restart();
        el.dataset.ready = "true";
      } catch { /* the flat line stays */ }
    };
    const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse") mouse = (e.clientX / innerWidth) * 2 - 1; };
    const onLost = () => { now3d = null; delete el.dataset.ready; };

    build();
    const size = new ResizeObserver(build);
    size.observe(el);
    // The model is made well before it comes on screen; drawing starts when it is close.
    const early = new IntersectionObserver(([e]) => { if (e.isIntersecting && !asked) load(); }, { rootMargin: "400% 0px" });
    const close = new IntersectionObserver(([e]) => { near = e.isIntersecting; restart(); }, { rootMargin: "30% 0px" });
    early.observe(el);
    // Or while the first screen is being read
    const idle = setTimeout(() => { if (!asked) load(); }, 2500);
    close.observe(el);
    addEventListener("resize", build);
    addEventListener("scroll", request, { passive: true });
    addEventListener("pointermove", onMove);
    can.addEventListener("webglcontextlost", onLost);
    return () => {
      gone = true;
      now3d = null;
      clearTimeout(idle);
      cancelAnimationFrame(frame);
      size.disconnect();
      early.disconnect();
      close.disconnect();
      removeEventListener("resize", build);
      removeEventListener("scroll", request);
      removeEventListener("pointermove", onMove);
      can.removeEventListener("webglcontextlost", onLost);
    };
  }, []);

  return (
    <div ref={wrap} className="group/hair relative isolate bg-[#164734]">
      <svg aria-hidden className="pointer-events-none absolute inset-0 -z-20 size-full overflow-hidden">
        <path ref={land} fill="var(--color-surface)" />
        <path ref={flat} fill="none" stroke="#5b2f1a" strokeWidth={16} className="group-data-[ready]/hair:hidden" />
      </svg>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute left-0 top-0 -z-10 w-full opacity-0 transition-opacity duration-700 group-data-[ready]/hair:opacity-100" />
      {children}
    </div>
  );
}
