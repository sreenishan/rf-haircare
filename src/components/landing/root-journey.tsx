"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * The landing page story: a pinned picture of the scalp that the camera
 * travels down, from the skin surface to the root, as the page scrolls.
 * Positions are fractions of the root image (x and y from its top left).
 */
const RATIO = 5250 / 2400;
const SURFACE = 0.31;
const ROOT = 0.819;
const ROOT_DEPTH_MM = 4;

type Step = {
  id: string;
  part: string;
  title: string;
  text: string;
  points?: string[];
  fact?: string;
  cam: [x: number, y: number, zoom: number];
  pin?: [x: number, y: number];
  /** A few words beside the pin, and which side has room for them. */
  label?: { text: string; side: "top" | "right" };
};

const STEPS: Step[] = [
  {
    id: "before",
    part: "The problem",
    title: "Hair fall starts long before it shows.",
    text: "Thinning builds slowly. Memory can't measure it, and phone photos from different angles can't prove it. By the time everyone notices, months have gone by.",
    cam: [0.66, 0.2, 1],
  },
  {
    id: "surface",
    part: "Scalp skin",
    title: "Start with a photo you can trust.",
    text: "The first visit records the scalp properly, so month three can be compared fairly with day one.",
    points: ["An on-screen outline for five standard views", "Light and sharpness checked before saving", "Later photos lined up with the first"],
    fact: "Flaking, redness and extra oil show up here first.",
    cam: [0.68, 0.33, 1],
    pin: [0.86, 0.303],
    label: { text: "The surface you can see", side: "top" },
  },
  {
    id: "gland",
    part: "Oil gland",
    title: "Care that carries on at home.",
    text: "Your doctors' plan goes to the patient's phone, and what happens at home comes back to the clinic.",
    points: ["A reminder for every dose", "Guided home photos each month", "Doses taken, shown before the review"],
    fact: "It makes the natural oil that keeps hair and scalp from drying out.",
    cam: [0.72, 0.48, 1.08],
    pin: [0.79, 0.482],
    label: { text: "Makes the scalp's natural oil", side: "top" },
  },
  {
    id: "follicle",
    part: "Follicle",
    title: "Grade it the same way every time.",
    text: "One case sheet for every visit, with the lists and treatment templates your own doctors choose.",
    points: ["Pull test, scalp findings and trichoscopy", "Norwood, Ludwig, Sinclair and SALT grades over time", "Signed, dated and printed on your letterhead"],
    fact: "The tunnel each hair grows from. In pattern hair loss it shrinks, and hair grows back finer.",
    cam: [0.64, 0.61, 1],
    pin: [0.668, 0.625],
    label: { text: "The tunnel around the hair", side: "right" },
  },
  {
    id: "bulb",
    part: "Hair bulb",
    title: "Hair takes months. Reviews should wait for it.",
    text: "Reviews are booked at the weeks your doctors choose, so progress is judged when there is progress to see.",
    points: ["Booked automatically from the plan", "Missed reviews flagged until rebooked", "Switch to video when travel is hard"],
    fact: "New hair is made here, at roughly 1 cm a month.",
    cam: [0.6, 0.77, 1.1],
    pin: [0.585, 0.765],
    label: { text: "Where new hair is made", side: "right" },
  },
  {
    id: "supply",
    part: "Blood supply",
    title: "Everything else that keeps a clinic running.",
    text: "PRP, GFC, microneedling and laser packages, tracked from the first payment to the last session.",
    points: ["Packages with part payments and invoices", "A log for every session", "Appointments, reviews and payments on one dashboard"],
    fact: "Small vessels bring the root the oxygen and nutrients it needs.",
    cam: [0.56, 0.88, 1],
    pin: [0.541, 0.873],
    label: { text: "Tiny vessels that feed the root", side: "right" },
  },
];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function RootJourney({ hero }: { hero: React.ReactNode }) {
  const [active, setActive] = useState(-1);
  const heroRef = useRef<HTMLDivElement>(null);
  const heroImg = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const marker = useRef<HTMLDivElement>(null);
  const depth = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cam = { x: STEPS[0].cam[0], y: 0.12, z: 1, hero: 0 };
    let frame = 0;
    let last = 0;

    const draw = (now: number) => {
      frame = 0;
      const stage = layer.current?.parentElement;
      if (!stage || !layer.current || !heroImg.current || !heroRef.current) return;
      const vw = stage.clientWidth;
      const vh = stage.clientHeight;
      const phone = window.innerWidth < 1024; // same width as the lg styles, scrollbar included

      // Where are we between the hero (-1) and the last step?
      const middles = [heroRef.current, ...stepRefs.current].map((el) => {
        const r = el!.getBoundingClientRect();
        return r.top + r.height / 2 - vh / 2;
      });
      let i = middles.findIndex((m) => m > 0);
      if (i === -1) i = middles.length;
      const t = i === 0 || i === middles.length ? 0 : -middles[i - 1] / (middles[i] - middles[i - 1]);
      const pos = i === 0 ? -1 : i - 2 + t;
      setActive(Math.round(pos));

      const from = STEPS[Math.max(0, Math.floor(pos))].cam;
      const to = STEPS[clamp(Math.floor(pos) + 1, 0, STEPS.length - 1)].cam;
      const k = pos < 0 ? 0 : pos - Math.floor(pos);
      const e = k * k * (3 - 2 * k);
      const goal = {
        x: mix(from[0], to[0], e),
        y: pos < 0 ? mix(0.12, STEPS[0].cam[1], pos + 1) : mix(from[1], to[1], e),
        z: calm ? 1 : mix(from[2], to[2], e),
        hero: clamp(pos + 1, 0, 1),
      };
      // Ease by elapsed time, so it feels the same on slow and fast screens.
      const ease = calm || !last ? 1 : 1 - Math.exp(-Math.min(now - last, 400) / 110);
      last = now;
      let moving = false;
      for (const key of ["x", "y", "z", "hero"] as const) {
        const gap = goal[key] - cam[key];
        if (Math.abs(gap) > 0.0004) moving = true;
        cam[key] += gap * (Math.abs(gap) > 0.0004 ? ease : 1);
      }

      const w = (phone ? Math.max(vw * 1.75, vh * 0.8) : Math.max(vw, vh * 1.2)) * cam.z;
      const h = w * RATIO;
      const x = clamp(vw * (phone ? 0.5 : 0.68) - cam.x * w, vw - w, 0);
      // On phones the words cover the lower half, so the picture may end above the bottom edge.
      const y = clamp(vh * (phone ? 0.27 : 0.5) - cam.y * h, vh * (phone ? 0.54 : 1) - h, 0);
      layer.current.style.width = `${w}px`;
      layer.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      const fade = clamp((cam.hero - 0.35) / 0.45, 0, 1);
      heroImg.current.style.opacity = String(1 - fade);
      heroImg.current.style.transform = calm ? "" : `scale(${1 + cam.hero * 0.35})`;

      const mm = clamp((cam.y - SURFACE) / (ROOT - SURFACE), 0, 1);
      if (marker.current) marker.current.style.top = `${mm * 100}%`;
      if (depth.current) depth.current.textContent = mm < 0.02 ? "Surface" : `${(mm * ROOT_DEPTH_MM).toFixed(1)} mm`;
      if (moving) request();
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    request();
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <section id="journey" aria-label="How it works, from the scalp to the root" className="relative bg-[#04100e] text-white">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div ref={layer} className="absolute left-0 top-0 w-full origin-top-left will-change-transform">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/journey-root.webp"
            srcSet="/landing/journey-root-1200.webp 1200w, /landing/journey-root.webp 2400w"
            sizes="(max-width: 1023px) 180vw, 108vw"
            alt="3D illustration of skin cut open to show a hair, its follicle, oil gland, bulb and blood vessels"
            width={2400}
            height={5250}
            className="block h-auto w-full max-w-none max-lg:[mask-image:linear-gradient(to_top,transparent,black_6%)]"
          />
          {STEPS.map((s, i) =>
            s.pin ? (
              <div
                key={s.id}
                aria-hidden
                style={{ left: `${s.pin[0] * 100}%`, top: `${s.pin[1] * 100}%` }}
                className={cn("absolute transition-opacity duration-200", i === active ? "opacity-100" : "opacity-0")}
              >
                {/* Two plain circles: a shadow as the ring made scrolling stop the first time it was drawn. */}
                <span className="absolute size-[28px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#5df2a3]/[0.28] max-lg:scale-[0.6]" />
                <span className="absolute size-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#5df2a3] max-lg:scale-[0.6]" />
                {s.label && (
                  <span
                    className={cn(
                      "absolute w-max rounded-[12px] bg-[#04100e]/90 px-[12px] py-[7px] lg:px-[14px] lg:py-[9px]",
                      s.label.side === "top" ? "bottom-[16px] left-0 -translate-x-1/2 lg:bottom-[22px]" : "left-[16px] top-0 -translate-y-1/2 lg:left-[24px]"
                    )}
                  >
                    <span className="block text-[14px] font-semibold leading-[18px] text-white lg:text-[16px] lg:leading-[21px]">{s.part}</span>
                    <span className="hidden max-w-[210px] text-[14px] leading-[19px] text-white/85 lg:block">{s.label.text}</span>
                  </span>
                )}
              </div>
            ) : null
          )}
        </div>
        <div ref={heroImg} className="absolute inset-0 origin-[60%_60%] will-change-[transform,opacity]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/journey-hero.webp"
            srcSet="/landing/journey-hero-1200.webp 1200w, /landing/journey-hero.webp 2400w"
            sizes="(max-width: 1023px) 180vh, 100vw"
            alt=""
            width={2400}
            height={1350}
            fetchPriority="high"
            className="size-full object-cover object-[60%_50%]"
          />
        </div>
        {/* Darker behind the words: left on wide screens, bottom on phones. */}
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(to_top,rgb(4_16_14/0.96)_38%,rgb(4_16_14/0.72)_56%,transparent_78%)] lg:bg-[linear-gradient(to_right,rgb(4_16_14/0.95)_20%,rgb(4_16_14/0.84)_38%,transparent_64%)]" />

        <div aria-hidden className={cn("absolute bottom-[14%] right-[40px] top-[20%] hidden w-[2px] rounded-full bg-white/50 transition-opacity duration-500 lg:block", active < 0 && "opacity-0")}>
          <div ref={marker} className="absolute left-1/2 flex -translate-y-1/2 items-center">
            <span className="size-[12px] -translate-x-1/2 rounded-full bg-[#5df2a3]" />
            <span className="absolute right-[14px] whitespace-nowrap rounded-full bg-[#04100e]/80 px-[12px] py-[5px] text-[13px] font-semibold tabular-nums">
              <span ref={depth}>Surface</span>
            </span>
          </div>
        </div>
      </div>

      {/* The picture sinks into the dark section that follows. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[60svh] bg-[linear-gradient(to_top,#04100e_4%,rgb(4_16_14/0.82)_30%,rgb(4_16_14/0.4)_62%,transparent)]" />

      <div className="relative -mt-[100svh]">
        <div ref={heroRef} className="mx-auto flex min-h-[100svh] max-w-[1840px] flex-col justify-end px-[20px] pb-[48px] pt-[110px] sm:px-[28px] lg:justify-center lg:px-[48px] lg:pb-[40px]">
          {hero}
        </div>
        {STEPS.map((s, i) => (
          <article
            key={s.id}
            id={`step-${s.id}`}
            ref={(el) => {
              stepRefs.current[i] = el;
            }}
            className="mx-auto flex min-h-[125svh] max-w-[1840px] flex-col justify-end px-[20px] pb-[64px] sm:px-[28px] lg:justify-center lg:px-[48px] lg:pb-0"
          >
            <div className="max-w-[560px] lg:max-w-[min(660px,46vw)]">
              <p className="text-[15px] font-semibold text-[#5df2a3]">{s.part}</p>
              <h2 className="mt-[10px] text-balance text-[38px] font-bold leading-[1.08] tracking-[-0.035em] sm:text-[46px] lg:text-[clamp(42px,4.5vw,84px)]">{s.title}</h2>
              <p className="mt-[16px] text-[16px] leading-[26px] text-white/85 lg:text-[18px] lg:leading-[29px]">{s.text}</p>
              {s.points && (
                <ul className="mt-[20px] divide-y divide-white/15 border-y border-white/15">
                  {s.points.map((p) => (
                    <li key={p} className="py-[11px] text-[15.5px] font-medium lg:text-[16.5px]">{p}</li>
                  ))}
                </ul>
              )}
              {s.fact && (
                <p className="mt-[16px] text-[14.5px] leading-[22px] text-white/75">
                  <span className="font-semibold text-white">About the {s.part.toLowerCase()}:</span> {s.fact}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
