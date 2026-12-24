"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Brings in new arrivals and moves the time line once a minute while the page is on screen. */
export function LiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => document.visibilityState === "visible" && router.refresh();
    const timer = setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
