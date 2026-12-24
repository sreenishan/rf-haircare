"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Video } from "lucide-react";
import { cn } from "@/lib/utils";

type Waiting = { room: string; name: string };

/** Where each side joins a call. */
const hrefFor = (side: "doctor" | "patient", room: string) =>
  side === "doctor" ? (room[0] === "r" ? `/reviews/${room.slice(1)}/room` : `/appointments/${room.slice(1)}/room`) : room[0] === "r" ? `/app/reviews/${room.slice(1)}` : "/app/visit/call";

/** Says on every page that the other person is waiting in a video call. */
export function CallAlert({ side }: { side: "doctor" | "patient" }) {
  const [list, setList] = useState<Waiting[]>([]);
  const path = usePathname();
  const inCall = /\/room$|^\/app\/visit\/call$|^\/app\/reviews\/\d+$/.test(path);
  useEffect(() => {
    if (inCall) return setList([]);
    let live = true;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/call/waiting", { cache: "no-store" });
        if (live && r.ok) setList(await r.json());
      } catch {}
    };
    look();
    const t = setInterval(look, 10_000);
    document.addEventListener("visibilitychange", look);
    return () => {
      live = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", look);
    };
  }, [inCall]);
  return (
    <div role="status" className={cn(side === "patient" && list.length > 0 && "fixed inset-x-[12px] bottom-[84px] z-40 rounded-[18px] border-2 border-[#5df2a3] bg-[#164734] shadow-[0_14px_44px_rgba(12,41,29,.38)] lg:bottom-[24px] lg:left-auto lg:right-[24px] lg:w-[460px]")}>
      {list.map((w) => (
        <div key={w.room} data-soft className={cn("flex flex-wrap items-center gap-x-[14px] gap-y-[10px] rounded-[16px] bg-[#164734] px-[16px] py-[13px] text-white", side === "doctor" && "card-in relative z-10 mb-[16px]")}>
          <span className="call-pulse grid size-[40px] shrink-0 place-items-center rounded-full bg-[#5df2a3] text-[#0b281c]"><Video size={21} aria-hidden /></span>
          <p className="min-w-0 flex-1 text-[15.5px] font-semibold">{side === "doctor" ? `${w.name} is waiting in the video call` : `${w.name || "Your doctor"} is ready for your video call`}</p>
          <Link href={hrefFor(side, w.room)} aria-label={`Join the video call with ${w.name || "your doctor"}`} className="inline-flex h-[44px] items-center rounded-[12px] bg-[#5df2a3] px-[20px] text-[15px] font-bold text-[#0b281c] hover:bg-[#7ff5b7] focus-visible:outline-white">Join</Link>
        </div>
      ))}
    </div>
  );
}
