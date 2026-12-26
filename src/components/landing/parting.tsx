"use client";

import { useEffect, useRef } from "react";

const STAGES = ["Day 1", "Month 1", "Month 2", "Month 3", "Month 4", "Month 5", "Month 6"];
const LAST = STAGES.length - 1;

/**
 * One full-screen scene: a head from above, with a wide parting on Day 1 that new hair fills
 * until Month 6 while the page scrolls. The head turns a little with the mouse. Without
 * WebGL2 a picture is shown.
 */
export function Parting({ from, to }: { from: string; to: string }) {
  const outer = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const names = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = outer.current!, cv = canvas.current!, list = names.current!;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let painter: import("./parting-gl").Parting | null = null;
    let gone = false, asked = false, near = false, frame = 0, aim = 0, turn = 0;

    /** Lights up the stages that have been reached, and the line between them. */
    const mark = (grown: number) => {
      const reached = grown * (LAST + 0.6), now = Math.min(LAST, Math.floor(reached));
      list.style.setProperty("--reached", String(Math.min(1, reached / LAST)));
      list.querySelectorAll("li").forEach((li, i) => {
        li.toggleAttribute("data-on", i <= now);
        if (i === now) li.setAttribute("aria-current", "step");
        else li.removeAttribute("aria-current");
      });
    };
    const flat = () => {
      cv.style.background = `url(/landing/parting.webp) ${cv.clientWidth >= 1024 ? "82% 100% / auto 82%" : "50% 100% / contain"} no-repeat`;
      mark(1);
      cv.dataset.ready = "";
    };
    const draw = () => {
      frame = 0;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (!near || !painter || !w) return;
      const grown = calm ? 1 : Math.min(1, Math.max(0, (-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - h)) * 1.12));
      mark(grown);
      turn += (aim - turn) * 0.12;
      const wide = (2.2727 * w) / h, two = w >= 1024; // from 1024 px the names stand at the left
      const ok = painter.paint({
        width: w, height: h, scale: Math.min(w < 700 ? 2 : 1.5, window.devicePixelRatio || 1),
        grown, turn: (calm ? 0 : (grown - 0.5) * 0.36) + turn,
        x: two ? wide * 0.24 : 0, y: two ? -0.55 : -0.7, size: Math.min(1.42, wide / 1.0),
      });
      if (!ok) return flat();
      cv.dataset.ready = "";
      if (Math.abs(aim - turn) > 0.002) request();
    };
    const request = () => {
      if (near && !frame) frame = requestAnimationFrame(draw);
    };
    const prepare = () => {
      if (asked || gone) return;
      asked = true;
      import("./parting-gl").then((m) => m.createParting(cv)).then((ready) => {
        if (gone) return;
        painter = ready;
        if (painter) request();
        else flat();
      }).catch(() => !gone && flat());
    };
    const onMove = (e: PointerEvent) => {
      if (calm || e.pointerType === "touch") return;
      aim = (e.clientX / window.innerWidth - 0.5) * 0.4;
      request();
    };
    const early = window.setTimeout(prepare, 2200);
    const seen = new IntersectionObserver(([e]) => {
      near = e.isIntersecting;
      if (near) prepare();
      request();
    }, { rootMargin: "600px" });
    seen.observe(el);
    mark(0);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      gone = true;
      clearTimeout(early);
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div ref={outer} data-quiet className="relative h-[340svh] motion-reduce:h-[100svh]" style={{ background: `linear-gradient(${from} 5%, #0d2f23 55%, ${to})` }}>
      <div className="sticky top-0 z-[2] h-[100svh] overflow-hidden">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(46%_58%_at_50%_52%,rgb(93_242_163/0.15),transparent)] lg:bg-[radial-gradient(40%_60%_at_62%_52%,rgb(93_242_163/0.15),transparent)]" />
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-0 transition-opacity duration-500 data-[ready]:opacity-100 motion-reduce:transition-none" />
        <ol ref={names} aria-label="Hair growth, stage by stage" className="absolute inset-x-[14px] top-[104px] mx-auto grid max-w-[760px] grid-cols-7 lg:inset-x-auto lg:left-[max(48px,calc(50vw-872px))] lg:top-1/2 lg:mx-0 lg:flex lg:-translate-y-[calc(50%-36px)] lg:flex-col">
          <span aria-hidden className="absolute left-[7.14%] right-[7.14%] top-[6px] h-[2px] bg-white/25 lg:bottom-[calc(100%/14)] lg:left-[6px] lg:right-auto lg:top-[calc(100%/14)] lg:h-auto lg:w-[2px]">
            <span className="block size-full origin-top-left bg-[#5df2a3] [transform:scaleX(var(--reached,0))] lg:[transform:scaleY(var(--reached,0))]" />
          </span>
          {STAGES.map((name) => (
            <li key={name} className="group relative flex flex-col items-center gap-[12px] text-white/60 transition-colors duration-300 data-[on]:text-white lg:h-[clamp(58px,9.4svh,92px)] lg:flex-row lg:gap-[26px]">
              <span aria-hidden className="size-[14px] shrink-0 rounded-full border-2 border-[#6b8a7c] bg-[#0a2119] transition-colors duration-300 group-data-[on]:border-[#5df2a3] group-data-[on]:bg-[#5df2a3]" />
              <span className="stage origin-left whitespace-nowrap text-[18px] leading-none opacity-0 transition-[opacity,transform] duration-300 group-aria-[current=step]:opacity-100 sm:opacity-100 lg:text-[clamp(26px,2vw,38px)] lg:group-aria-[current=step]:scale-[1.9] motion-reduce:transition-none">{name}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
