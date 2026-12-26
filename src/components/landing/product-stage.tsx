"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** The clinic screens and the patient app in 3D. Phones get their own, simpler view. */

const SCREENS = [
  {
    id: "dashboard",
    label: "Dashboard",
    text: "Who is waiting, who comes next and what needs you today, all on one screen.",
    alt: "Clinic dashboard with today's visits, reviews and sessions on a time line, and two patients whose first photos are missing",
  },
  {
    id: "patient",
    label: "Patient record",
    text: "The first photo beside the latest one, with the next review and sessions close by.",
    alt: "Patient record with an illustrated baseline crown photo beside the latest one, 12 weeks later",
  },
  {
    id: "case-sheet",
    label: "Case sheet",
    text: "Every visit signed and dated, with the doctor's grades listed over time.",
    alt: "Case sheets with diagnosis, pull test and scalp findings for two visits, and a history of grades",
  },
];

const APP: [string, string][] = [
  ["Dose reminders", "Tap Taken after each dose; the doctor sees adherence before the review."],
  ["Monthly home photos", "The same guided views, checked for light and focus before they are sent."],
  ["Progress the doctor releases", "Before-and-after photos lined up fairly, with the doctor's note."],
  ["Reviews and refills", "See the next review, switch to video, and reorder prescribed products."],
];
const PHONE_ALT = "Patient app home screen with a ring showing one of three doses taken today";
const wide = "mx-auto w-full max-w-[1840px] px-[20px] sm:px-[28px] lg:px-[48px]";
const h2 = "text-balance text-[34px] font-bold leading-[1.06] sm:text-[44px] lg:text-[clamp(42px,3.9vw,76px)]";

/** Calls `draw` with the eased mouse, and how far the element has come into the screen. */
function useMotion(ref: React.RefObject<HTMLElement | null>, draw: (mx: number, my: number, enter: number) => void) {
  const fn = useRef(draw);
  useEffect(() => { fn.current = draw; });
  useEffect(() => {
    const el = ref.current!, calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, near = false, mx = 0, my = 0, ax = 0, ay = 0;
    const run = () => {
      frame = 0;
      if (!near) return;
      const r = el.getBoundingClientRect(), h = window.innerHeight;
      mx += (ax - mx) * 0.1;
      my += (ay - my) * 0.1;
      const clamp = (v: number) => Math.min(1, Math.max(0, v));
      fn.current(mx, my, calm ? 1 : clamp((h - r.top) / (h * 0.9)));
      if (Math.abs(ax - mx) + Math.abs(ay - my) > 0.004) ask();
    };
    const ask = () => { if (!frame && near) frame = requestAnimationFrame(run); };
    const move = (e: PointerEvent) => {
      if (calm || e.pointerType === "touch") return;
      ax = (e.clientX / window.innerWidth) * 2 - 1;
      ay = (e.clientY / window.innerHeight) * 2 - 1;
      ask();
    };
    const seen = new IntersectionObserver(([e]) => { near = e.isIntersecting; ask(); }, { rootMargin: "300px" });
    seen.observe(el);
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
      window.removeEventListener("pointermove", move);
    };
  }, [ref]);
}

const note = <p className="mt-[14px] text-[13px] leading-[19px] text-white/75 sm:text-center">Real screens from a demo clinic. The patients are made up and the photos are illustrations.</p>;

export function ClinicScreens() {
  const [front, setFront] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  useMotion(box, (mx, my, enter) => {
    if (world.current) world.current.style.transform = `rotateX(${(1 - enter) * 34 - my * 3}deg) rotateY(${mx * 7}deg) translateY(${(1 - enter) * 60}px)`;
  });
  const place = ["translate3d(0,0,0)", "translate3d(56%,0,-480px) rotateY(-32deg)", "translate3d(-56%,0,-480px) rotateY(32deg)"];
  return (
    <div ref={box} className={cn(wide, "relative z-[2] pb-[24px] pt-[76px] lg:pt-[110px]")}>
      <div className="max-w-[1000px] sm:mx-auto sm:text-center">
        <h2 className={h2}>This is what your team opens every morning.</h2>
      </div>
      <SwipeCards />
      <div className="mt-[34px] [perspective:1700px] max-sm:hidden lg:mt-[54px]">
        <div ref={world} className="relative mx-auto aspect-[16/10] w-[72%] [transform-style:preserve-3d] lg:w-[min(60%,108svh)]">
          {SCREENS.map((s, i) => {
            const at = (i - front + SCREENS.length) % SCREENS.length;
            return (
              <button key={s.id} type="button" onClick={() => setFront(i)} aria-label={at ? `Show: ${s.label}` : s.label} aria-current={!at}
                style={{ transform: place[at] }}
                className={cn("absolute inset-0 overflow-hidden rounded-[18px] border-[6px] border-[#0a1613] bg-[#0a1613] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:rounded-[26px] lg:border-[10px]", at && "cursor-pointer")}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/landing/${s.id}.webp`} alt={s.alt} width={2160} height={1350} loading="lazy" decoding="async" className="block h-auto w-full" />
                <span aria-hidden className={cn("absolute inset-0 bg-[#04100e] transition-opacity duration-500", at ? "opacity-55 hover:opacity-35" : "opacity-0")} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mx-auto mt-[34px] flex max-w-[760px] flex-col items-center text-center max-sm:hidden">
        <div className="flex gap-[8px]">
          {SCREENS.map((s, i) => (
            <button key={s.id} type="button" onClick={() => setFront(i)} aria-pressed={i === front} className={cn("min-h-[44px] rounded-full px-[16px] text-[14px] font-semibold sm:px-[22px] sm:text-[15px]", i === front ? "bg-[#5df2a3] text-[#0b281c]" : "bg-white/10 text-white hover:bg-white/20")}>{s.label}</button>
          ))}
        </div>
        <p className="mt-[16px] min-h-[54px] text-[17px] leading-[27px] text-white/85">{SCREENS[front].text}</p>
      </div>
      {note}
    </div>
  );
}

export function PatientPhone() {
  const box = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const cards = useRef<HTMLUListElement>(null);
  useMotion(box, (mx, my, enter) => {
    if (!phone.current) return;
    const small = window.innerWidth < 1024, r = (small ? phone.current.parentElement! : box.current!).getBoundingClientRect(), mid = (r.top + r.height / 2) / window.innerHeight - 0.5; // 0 when it is in the middle
    // On phones it turns to the front and stands straight in the middle of the screen.
    if (small) phone.current.style.transform = `rotateX(${mid * 14}deg) rotateY(${mid * -52}deg)`;
    else phone.current.style.transform = `rotateX(${mid * 18 - my * 5}deg) rotateY(${-22 + mid * -46 + mx * 12}deg) rotateZ(${mid * 5}deg)`;
    cards.current?.querySelectorAll<HTMLElement>("li").forEach((li, i) => {
      const deep = [1, 1.7, 1.5, 0.8][i], on = Math.min(1, Math.max(0, enter * 2.2 - 0.6 - i * 0.22));
      li.style.transform = small ? "" : `translate3d(${mx * -16 * deep}px, ${mid * 120 * deep + (1 - on) * 40}px, 0)`;
      li.style.opacity = String(small ? 1 : on);
    });
  });
  const spot = ["lg:left-[4%] lg:top-[12%]", "lg:right-[3%] lg:top-[4%]", "lg:left-[8%] lg:bottom-[12%]", "lg:right-[5%] lg:bottom-[18%]"];
  return (
    <div ref={box} className={cn(wide, "relative z-[2] pb-[24px] pt-[76px] lg:pt-[110px]")}>
      <div className="max-w-[900px] lg:mx-auto lg:text-center">
        <h2 className={h2}>The patient app keeps treatment on track.</h2>
        <p className="mt-[16px] text-[17px] leading-[27px] text-white/85 lg:text-[19px]">Patients activate it with the QR code shown at the clinic. No app store needed.</p>
      </div>
      <div className="relative mt-[44px] lg:mt-[56px]">
        <div className="[perspective:1300px]">
          <div ref={phone} className="relative mx-auto w-[min(320px,80vw)] [transform-style:preserve-3d] lg:w-[min(340px,38svh)]">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} aria-hidden className="absolute inset-0 rounded-[44px] bg-[#0f2a20]" style={{ transform: `translateZ(${-3 * (i + 1)}px)`, backgroundColor: i === 8 ? "#06130e" : i % 2 ? "#1f4a39" : "#173b2d" }} />
            ))}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/app-home.webp" alt={PHONE_ALT} width={780} height={1560} loading="lazy" className="relative block h-auto w-full rounded-[44px] border-[9px] border-[#0a1613]" />
          </div>
        </div>
        <ul ref={cards} className="mt-[40px] grid divide-y divide-white/15 border-y border-white/15 sm:max-lg:grid-cols-2 sm:max-lg:gap-x-[36px] sm:max-lg:divide-y-0 sm:max-lg:border-b-0 lg:mt-0 lg:divide-y-0 lg:border-0">
          {APP.map(([t, d], i) => (
            <li key={t} className={cn("py-[18px] lg:absolute lg:w-[min(330px,25vw)] lg:rounded-[18px] lg:bg-[#164734] lg:p-[20px]", spot[i])}>
              <h3 className="text-[19px] font-bold text-white lg:text-[18px] lg:text-[#5df2a3]">{t}</h3>
              <p className="mt-[4px] text-[16px] leading-[25px] text-white/85 lg:mt-[6px] lg:text-[15.5px] lg:leading-[24px] lg:text-white/90">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** The clinic screens on a phone: large cards to swipe, the next one always in sight. */
function SwipeCards() {
  const [now, setNow] = useState(0);
  const row = useRef<HTMLUListElement>(null);
  const gap = (el: HTMLElement) => (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft;
  function onScroll() {
    const el = row.current!, step = gap(el);
    if (!step) return;
    const at = el.scrollLeft / step, end = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    setNow(end ? SCREENS.length - 1 : Math.round(at));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // The card in front stands straight, the others lean back a little.
    el.querySelectorAll<HTMLElement>("[data-lean]").forEach((c, i) => {
      const off = Math.max(-1, Math.min(1, i - at));
      c.style.transform = end && i === SCREENS.length - 1 ? "" : `perspective(900px) rotateY(${off * -16}deg) scale(${1 - Math.abs(off) * 0.05})`;
    });
  }
  useEffect(onScroll, []);
  const go = (i: number) => row.current?.scrollTo({ left: gap(row.current) * i, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <div className="mt-[26px] sm:hidden">
      <ul ref={row} onScroll={onScroll} tabIndex={0} aria-label="Clinic screens, swipe to see more" className="relative -mx-[20px] flex snap-x snap-mandatory scroll-px-[20px] gap-[14px] overflow-x-auto px-[20px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SCREENS.map((s, i) => (
          <li key={s.id} className="w-[84%] shrink-0 snap-start">
            <div data-lean className={cn("overflow-hidden rounded-[24px] border-[6px] border-[#0a1613] bg-[#ffeec9]", i === now ? "origin-center" : i > now ? "origin-left" : "origin-right")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/landing/${s.id}-phone.webp`} alt={s.alt} width={780} height={1280} loading="lazy" decoding="async" className="block aspect-[780/1060] h-auto w-full object-cover object-top" />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-[20px] flex items-start justify-between gap-[16px]">
        <div aria-live="polite" className="min-h-[88px]">
          <h3 className="text-[21px] font-bold">{SCREENS[now].label}</h3>
          <p className="mt-[4px] text-[16.5px] leading-[26px] text-white/85">{SCREENS[now].text}</p>
        </div>
        <div className="-mr-[10px] -mt-[8px] flex shrink-0">
          {SCREENS.map((s, i) => (
            <button key={s.id} type="button" onClick={() => go(i)} aria-label={`Show: ${s.label}`} aria-current={i === now} className="grid h-[44px] w-[28px] place-items-center">
              <span className={cn("h-[8px] rounded-full transition-all duration-300", i === now ? "w-[22px] bg-[#5df2a3]" : "w-[8px] bg-white/35")} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
