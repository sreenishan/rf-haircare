"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import css from "./root-journey.module.css";

/**
 * The landing page story. The stage stays in place while the page scrolls:
 * the camera travels down a picture of the scalp, from the skin to the root,
 * and the words sit on a glass card that swings in and out in 3D.
 * Positions are fractions of the root picture (x and y from its top left).
 */
type Cam = [x: number, y: number, zoom: number];
type Step = {
  id: string;
  part: string;
  title: string;
  text: string;
  points?: string[];
  fact?: string;
  cam: Cam;
  /** The place in the picture that the green dot marks. */
  pin?: [x: number, y: number];
  label?: string;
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
    label: "The surface you can see",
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
    label: "Makes the scalp's natural oil",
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
    label: "The tunnel around the hair",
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
    label: "Where new hair is made",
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
    label: "Tiny vessels that feed the root",
  },
];

const CAMS: Cam[] = [[0.66, 0.12, 1], ...STEPS.map((s) => s.cam)];
const LAST = STEPS.length;
/** Height of the root picture for each pixel of width. */
const RATIO = 5250 / 2400;
/** The file has a strip added on the right, so the hair can stand further left without a gap. */
const FILE_WIDTH = 2760 / 2400;
/** Scroll distance from one step to the next, in screen heights. */
const STRIDE = 1.25;
/** The same condition as in root-journey.module.css: the card is on the left, not at the bottom. */
const WIDE = "(min-width: 1024px), (min-width: 700px) and (orientation: landscape)";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** How far a card has swung away: 0 while it is being read, then up to 1 or -1. */
function turned(distance: number) {
  const still = 0.24;
  const a = Math.abs(distance);
  return a < still ? 0 : Math.sign(distance) * smooth(clamp((a - still) / 0.38, 0, 1));
}

export function RootJourney({ hero }: { hero: React.ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLImageElement>(null);
  const top = useRef<HTMLImageElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const stageEl = stage.current!;
    const rootEl = root.current!;
    const topEl = top.current!;
    const endEl = end.current!;
    const pinEl = pin.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideQuery = window.matchMedia(WIDE);
    const mouse = { x: 0, y: 0, toX: 0, toY: 0 };
    let frame = 0;
    let last = 0;
    let pos = -1; // 0 is the hero, 1 the first step

    const draw = (now: number) => {
      frame = 0;
      const vw = stageEl.clientWidth;
      const vh = stageEl.clientHeight;
      const wide = wideQuery.matches;
      const goal = clamp(-section.current!.getBoundingClientRect().top / (vh * STRIDE), 0, LAST);
      if (pos < 0) pos = goal;
      // Ease by elapsed time, so it feels the same on slow and fast screens.
      const ease = calm ? 1 : 1 - Math.exp(-Math.min(last ? now - last : 16, 60) / 130);
      last = now;
      pos = Math.abs(goal - pos) > 0.0004 ? pos + (goal - pos) * ease : goal;
      mouse.x += (mouse.toX - mouse.x) * ease * 0.7;
      mouse.y += (mouse.toY - mouse.y) * ease * 0.7;

      const active = Math.round(pos);
      cards.current.forEach((el, i) => {
        if (!el) return;
        const d = calm ? (i === active ? 0 : 1) : turned(pos - i);
        const near = 1 - Math.abs(d);
        // On the parts, not the card: a see-through parent would switch off the glass blur.
        el.style.setProperty("--shown", String(clamp(1.05 - Math.abs(d) * 1.3, 0, 1)));
        el.classList.toggle(css.active, i === active);
        const lift = wide ? "translateY(-50%) " : "";
        if (calm) {
          el.style.transform = lift || "none";
          return;
        }
        const swing = d * 48 + near * mouse.x * 11 + (wide ? 7 * near : 0);
        const tip = -d * 26 - near * mouse.y * 8;
        el.style.transform = `${lift}translate3d(${wide ? -Math.abs(d) * 90 : 0}px, ${-d * vh * 0.42}px, ${-Math.abs(d) * 420}px) rotateY(${swing}deg) rotateX(${tip}deg)`;
        el.style.setProperty("--shine-x", `${50 + mouse.x * 45}%`);
        el.style.setProperty("--shine-y", `${20 + mouse.y * 45}%`);
      });

      // The camera: which part of the picture is on screen
      const i = Math.min(LAST - 1, Math.floor(pos));
      const t = calm ? active - i : smooth(pos - i);
      const [cx, cy, zoom] = CAMS[i].map((v, k) => mix(v, CAMS[i + 1][k], t));
      // Wide: on the right side only, with the bright hair in the middle of the free space
      const w = (wide ? Math.max(vw * 0.62, vh * 0.5) : Math.max(vw * 1.3, vh * 0.6)) * zoom;
      const h = w * RATIO;
      const x = wide ? vw - w * 1.13 : clamp(vw * 0.5 - cx * w, vw - w * FILE_WIDTH, 0);
      const y = clamp(vh * (wide ? 0.5 : 0.27) - cy * h, vh * (wide ? 1 : 0.54) - h, 0);
      rootEl.style.width = `${w * FILE_WIDTH}px`;
      rootEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      // The first picture fades into the second between the hero and the first step
      const fade = clamp((pos - 0.3) / 0.45, 0, 1);
      topEl.style.opacity = String(1 - fade);
      // Its edges are see-through, so the second one waits until the page moves
      rootEl.style.opacity = String(clamp(pos / 0.5, 0, 1));
      topEl.style.transform = calm ? "" : `scale(${1 + Math.min(pos, 1) * 0.35})`;
      // At the end, the picture sinks into the dark section that follows
      endEl.style.opacity = String(clamp((pos - LAST + 0.5) / 0.4, 0, 1));

      const step = STEPS[active - 1];
      const show = !!step?.pin && Math.abs(pos - active) < 0.24;
      pinEl.style.opacity = show ? "1" : "0";
      if (show) {
        const px = x + step.pin![0] * w;
        pinEl.style.transform = `translate(${px}px, ${y + step.pin![1] * h}px)`;
        const [name, detail] = pinEl.querySelectorAll<HTMLElement>("b, span");
        if (name.textContent !== step.part) {
          name.textContent = step.part;
          detail.textContent = step.label ?? "";
        }
        pinEl.classList.toggle(css.left, px + name.parentElement!.offsetWidth + 32 > vw);
      }

      if (pos !== goal || Math.abs(mouse.toX - mouse.x) + Math.abs(mouse.toY - mouse.y) > 0.002) request();
      else last = 0;
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || calm || section.current!.getBoundingClientRect().bottom < 0) return;
      mouse.toX = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.toY = (e.clientY / window.innerHeight) * 2 - 1;
      request();
    };
    // A keyboard user who tabs back to the buttons gets taken back to them.
    const heroEl = cards.current[0]!;
    const onFocus = () => {
      if (Math.round(pos) !== 0) section.current!.scrollIntoView();
    };

    request();
    heroEl.addEventListener("focusin", onFocus);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      heroEl.removeEventListener("focusin", onFocus);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, []);

  return (
    <section ref={section} id="journey" aria-label="How it works, from the scalp to the root" className={css.section} style={{ height: `${(LAST * STRIDE + 1) * 100}svh` }}>
      {/* Where the menu links land */}
      {STEPS.map((s, i) => (
        <span key={s.id} id={`step-${s.id}`} aria-hidden className="absolute left-0" style={{ top: `${(i + 1) * STRIDE * 100}svh` }} />
      ))}
      <div ref={stage} className={css.stage}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={root}
          src="/landing/journey-root-wide.webp"
          srcSet="/landing/journey-root-wide-1380.webp 1380w, /landing/journey-root-wide.webp 2760w"
          sizes="(max-width: 1023px) 155vw, 78vw"
          alt="3D illustration of skin cut open to show a hair, its follicle, oil gland, bulb and blood vessels"
          width={2760}
          height={5250}
          className={css.root}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={top}
          src="/landing/journey-hero.webp"
          srcSet="/landing/journey-hero-1200.webp 1200w, /landing/journey-hero.webp 2400w"
          sizes="(max-width: 1023px) 115vh, 76vw"
          alt=""
          width={2400}
          height={1350}
          fetchPriority="high"
          className={css.top}
        />
        <div aria-hidden className={css.shade} />
        <div ref={end} aria-hidden className={css.end} />
        <div ref={pin} aria-hidden className={css.pin}>
          <i />
          <div className={css.label}>
            <b />
            <span />
          </div>
        </div>
        <div className={css.words}>
          <div className={css.column}>
            <div ref={(el) => { cards.current[0] = el; }} className={cn(css.card, css.hero, css.active)}>
              <div aria-hidden className={css.glass} />
              <div className={css.inner}>{hero}</div>
            </div>
            {STEPS.map((s, i) => (
              <article key={s.id} ref={(el) => { cards.current[i + 1] = el; }} className={css.card}>
                <div aria-hidden className={css.glass} />
                <div className={css.inner}>
                  <p className={css.part}>{s.part}</p>
                  <h2 className={css.title}>{s.title}</h2>
                  <p className={css.text}>{s.text}</p>
                  {s.points && (
                    <ul className={css.points}>
                      {s.points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}
                  {s.fact && (
                    <p className={css.fact}>
                      <b>About the {s.part.toLowerCase()}:</b> {s.fact}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
