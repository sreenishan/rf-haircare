"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";

const KEY = "hs-reminders";

/**
 * Turns on device reminders for today's remaining doses. While the app is
 * open the browser shows a notification at each dose time; the integrated
 * RF Health app delivers the same schedule as push notifications.
 */
export function ReminderToggle({ times }: { times: { time: string; label: string }[] }) {
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      setOn(localStorage.getItem(KEY) === "1" && typeof Notification !== "undefined" && Notification.permission === "granted");
    } catch {}
  }, []);

  useEffect(() => {
    if (!on) return;
    const now = new Date();
    const timers = times
      .map(({ time, label }) => {
        const [h, m] = time.split(":").map(Number);
        const at = new Date(now);
        at.setHours(h, m, 0, 0);
        const ms = at.getTime() - now.getTime();
        return ms > 0 ? setTimeout(() => new Notification("Time for your hair treatment", { body: label }), ms) : null;
      })
      .filter(Boolean) as ReturnType<typeof setTimeout>[];
    return () => timers.forEach(clearTimeout);
  }, [on, times]);

  async function toggle() {
    if (on) {
      setOn(false);
      try { localStorage.setItem(KEY, "0"); } catch {}
      setMsg("Reminders are off.");
      return;
    }
    if (typeof Notification === "undefined") {
      setMsg("This browser can't show reminders.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setMsg("Reminders are blocked. Allow notifications in your browser settings.");
      return;
    }
    setOn(true);
    try { localStorage.setItem(KEY, "1"); } catch {}
    const left = times.filter((t) => t.time > `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`).length;
    setMsg(`Reminders are on. ${left} more today.`);
  }

  return (
    <div>
      <div className="flex items-center gap-[13px]">
        <Bell size={23} className="shrink-0 text-accent" aria-hidden />
        <div className="min-w-0 flex-1">
          <p id="reminders" className="text-[15.5px] font-semibold">Reminders</p>
          <p className="text-[14px] text-ink-3">On this phone, while the app is open</p>
        </div>
        <button type="button" role="switch" aria-checked={on} aria-labelledby="reminders" onClick={toggle} className={cn("h-[32px] w-[54px] shrink-0 rounded-full p-[3px] transition-colors duration-200", on ? "bg-accent" : "bg-[#8ba39c]")}>
          <span className={cn("block size-[26px] rounded-full bg-[#fff] transition-transform duration-200", on && "translate-x-[22px]")} />
        </button>
      </div>
      {msg && <p role="status" className="mt-[10px] text-[14px] text-ink-2">{msg}</p>}
    </div>
  );
}
