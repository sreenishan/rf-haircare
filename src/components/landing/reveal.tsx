"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Fades content up once as it enters the viewport. Uses IntersectionObserver
 * (no scroll listeners) and only transform/opacity. Content is visible
 * straight away for people who prefer reduced motion, and without JavaScript.
 */
export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"static" | "hidden" | "shown">("static");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92) return; // already on screen: no animation
    setState("hidden");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setState("shown");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={state === "static" ? undefined : { transitionDelay: `${delay}ms` }}
      className={cn(
        state !== "static" && "transition-[opacity,transform] duration-[800ms] ease-[cubic-bezier(0.32,0.72,0,1)]",
        state === "hidden" && "translate-y-10 opacity-0",
        state === "shown" && "translate-y-0 opacity-100",
        className
      )}
    >
      {children}
    </div>
  );
}
