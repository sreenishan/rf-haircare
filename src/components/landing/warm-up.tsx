"use client";

import { useEffect, useState } from "react";

/**
 * The first time a browser meets a rounded picture, a soft shadow or a round glow, it prepares for a third
 * of a second, and scrolling stops. Here it meets tiny ones behind the header while the page
 * opens, when nothing moves yet. They are taken away after a few seconds.
 */
export function WarmUp() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setDone(true), 5000);
    return () => clearTimeout(t);
  }, []);
  if (done) return null;
  /* eslint-disable @next/next/no-img-element */
  const src = "/landing/tiny.webp";
  return (
    <div aria-hidden className="tone pointer-events-none absolute left-[240px] top-[24px] z-[1] flex items-start gap-[4px]">
      <img src={src} alt="" width={12} height={9} className="h-[9px] w-[12px] rounded-[3px]" />
      <img src={src} alt="" width={16} height={12} className="h-[12px] w-[16px] rounded-[4px] border-[2px] border-[#0a1613] shadow-[0_5px_9px_-3px_rgb(0_0_0/0.6)]" />
      <span className="relative block h-[9px] w-[12px] overflow-hidden rounded-[3px] shadow-[0_5px_9px_-3px_rgb(0_0_0/0.6)]"><img src={src} alt="" width={12} height={9} className="h-full w-full" /><i className="absolute inset-[3px] rounded-full bg-[#5df2a3] shadow-[0_1px_3px_rgb(4_16_14/0.45)]" /></span>
      <span className="block rounded-[4px] bg-surface p-[2px] shadow-[var(--shadow-inset-sm)]"><span className="block overflow-hidden rounded-[3px] border border-white/60 shadow-[var(--shadow-card)]"><img src={src} alt="" width={12} height={9} className="block h-[9px] w-[12px]" /></span></span>
      <span className="block rounded-[4px] bg-surface p-[2px] shadow-[var(--shadow-inset)]"><span className="block size-[6px] rounded-[2px] bg-surface shadow-[var(--shadow-raised-sm)]" /></span>
      <span className="block size-[12px] bg-[radial-gradient(46%_58%_at_50%_52%,rgb(93_242_163/0.15),transparent)]" />
    </div>
  );
}
