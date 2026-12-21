"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";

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
      setMsg("Reminders off on this device.");
      return;
    }
    if (typeof Notification === "undefined") {
      setMsg("This browser can't show reminders. The RF Health app on your phone sends them.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setMsg("Notifications are blocked. Allow them in your browser settings to get reminders.");
      return;
    }
    setOn(true);
    try { localStorage.setItem(KEY, "1"); } catch {}
    const left = times.filter((t) => t.time > `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`).length;
    setMsg(`Reminders on. ${left} more today.`);
  }

  return (
    <div>
      <button type="button" onClick={toggle} className="flex h-[40px] w-full items-center justify-center gap-[8px] rounded-[12px] bg-surface text-[13.5px] font-medium text-accent shadow-[var(--shadow-raised-sm)] active:shadow-[var(--shadow-inset-sm)] hover:bg-accent-soft">
        {on ? <BellOff size={16} /> : <Bell size={16} />} {on ? "Turn off reminders on this device" : "Turn on reminders on this device"}
      </button>
      {msg && <p role="status" className="mt-[6px] text-center text-[12.5px] text-ink-3">{msg}</p>}
    </div>
  );
}
