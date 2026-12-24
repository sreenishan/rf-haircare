"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/** Hair moving in the wind behind the sign-in and sign-up forms. Stays still for people who ask for less motion. */
export function AuthBackdrop() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = video.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.play().catch(() => {});
  }, []);

  return (
    <>
      <div aria-hidden className="auth-hair absolute inset-0 -z-10 overflow-hidden">
        <video
          ref={video}
          src="/auth/hair-wind.mp4"
          poster="/auth/hair-wind.webp"
          muted
          loop
          playsInline
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="absolute inset-0 size-full object-cover object-[80%_50%]"
        />
      </div>
      <button
        type="button"
        onClick={() => (playing ? video.current?.pause() : video.current?.play())}
        aria-label={playing ? "Pause background video" : "Play background video"}
        className="absolute bottom-[24px] right-[24px] hidden size-[44px] items-center justify-center rounded-full border border-white/25 bg-[#04100e]/70 text-white hover:bg-[#04100e] lg:flex"
      >
        {playing ? <Pause className="size-[17px]" aria-hidden /> : <Play className="size-[17px]" aria-hidden />}
      </button>
    </>
  );
}
