"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

const MONTHS = 6;
const HOLD_MS = 2200;
const stage = (p: number) => {
  const m = Math.floor(p * MONTHS + 0.02);
  return m === 0 ? "Day 1" : `Month ${m}`;
};

/** A 3D film of hair growing over six months, with a timeline to scrub. */
export function RegrowthPlayer() {
  const video = useRef<HTMLVideoElement>(null);
  const wantsPlay = useRef(true);
  const visible = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) wantsPlay.current = false;
    let frame = 0;
    let hold: ReturnType<typeof setTimeout> | undefined;

    const tick = () => {
      if (v.duration) setProgress(v.currentTime / v.duration);
      frame = v.paused ? 0 : requestAnimationFrame(tick);
    };
    const onPlay = () => {
      clearTimeout(hold);
      setPlaying(true);
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onPause = () => {
      if (!v.ended) setPlaying(false);
    };
    // Rest on the last month, then start again from day 1.
    const onEnded = () => {
      setProgress(1);
      hold = setTimeout(() => {
        if (!wantsPlay.current || !visible.current) return setPlaying(false);
        v.currentTime = 0;
        v.play().catch(() => setPlaying(false));
      }, HOLD_MS);
    };
    // Plays only while on screen.
    const io = new IntersectionObserver(
      ([e]) => {
        visible.current = e.isIntersecting;
        if (e.isIntersecting && wantsPlay.current) v.play().catch(() => setPlaying(false));
        else if (!e.isIntersecting) v.pause();
      },
      { threshold: 0.35 }
    );
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onEnded);
    io.observe(v);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(hold);
      io.disconnect();
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onEnded);
    };
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (playing) {
      wantsPlay.current = false;
      v.pause();
      setPlaying(false);
    } else {
      wantsPlay.current = true;
      if (v.ended) v.currentTime = 0;
      v.play().catch(() => setPlaying(false));
    }
  };

  const seek = (p: number) => {
    const v = video.current;
    if (!v) return;
    wantsPlay.current = false;
    v.pause();
    setPlaying(false);
    setProgress(p);
    if (v.duration) v.currentTime = Math.min(p * v.duration, v.duration - 0.01);
    else {
      v.addEventListener("loadedmetadata", () => (v.currentTime = Math.min(p * v.duration, v.duration - 0.01)), { once: true });
      v.load();
    }
  };

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-[#c08a63]">
        <video
          ref={video}
          muted
          playsInline
          preload="none"
          poster="/landing/regrowth-day1.webp"
          src="/landing/regrowth.mp4"
          aria-label="Animation of a thin patch of scalp filling with hair over six months"
          className="absolute inset-0 size-full object-cover"
        />
        <span className="absolute left-[14px] top-[14px] rounded-full bg-[#164734]/90 px-[16px] py-[8px] text-[16px] font-semibold tabular-nums text-white lg:text-[18px]">{stage(progress)}</span>
        {/* Day 1 stays in the corner, so there is always something to compare with. */}
        <div className="absolute bottom-[14px] right-[14px] w-[27%] overflow-hidden rounded-[12px] border-2 border-white shadow-[0_6px_20px_rgb(22_71_52/0.45)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/regrowth-day1-small.webp" alt="" width={480} height={360} loading="lazy" className="block h-auto w-full" />
          <span className="absolute bottom-[6px] left-[6px] rounded-full bg-white px-[9px] py-[3px] text-[12px] font-semibold text-[#0c291e]">Day 1</span>
        </div>
      </div>

      <div className="mt-[16px] flex items-center gap-[16px]">
        <button type="button" onClick={toggle} aria-label={playing ? "Pause the animation" : "Play the animation"} className="flex size-[48px] shrink-0 items-center justify-center rounded-full bg-[#5df2a3] text-[#0b281c] hover:bg-[#86f7bb] active:scale-[0.96]">
          {playing ? <Pause className="size-[20px]" fill="currentColor" aria-hidden /> : <Play className="ml-[2px] size-[20px]" fill="currentColor" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={progress}
            onChange={(e) => seek(Number(e.target.value))}
            aria-label="Time since treatment started"
            aria-valuetext={stage(progress)}
            className="block h-[28px] w-full cursor-pointer accent-[#5df2a3]"
          />
          <div aria-hidden className="flex justify-between text-[14px] text-white/80">
            <span>Day 1</span>
            <span>Month 3</span>
            <span>Month 6</span>
          </div>
        </div>
      </div>
    </div>
  );
}
