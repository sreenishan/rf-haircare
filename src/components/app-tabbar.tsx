"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, House, LineChart, Menu, Pill } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/app", label: "Home", icon: House },
  { href: "/app/doses", label: "Doses", icon: Pill },
  { href: "/app/photos", label: "Photos", icon: Camera },
  { href: "/app/progress", label: "Progress", icon: LineChart },
  { href: "/app/more", label: "More", icon: Menu },
];

const MORE = ["/app/more", "/app/reviews", "/app/shop", "/app/expect", "/app/privacy", "/app/questionnaire"];

/** Bottom tab bar of the patient app. */
export function AppTabBar() {
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/app" ? pathname === "/app" : href === "/app/more" ? MORE.some((m) => pathname.startsWith(m)) : pathname.startsWith(href);
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-30 bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_18px_-8px_rgb(163_177_198/0.6)] backdrop-blur">
      <ul className="mx-auto grid max-w-[520px] grid-cols-5 gap-[4px] px-[8px] py-[6px] md:max-w-[640px]">
        {TABS.map((t) => {
          const on = active(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className={cn("flex h-[54px] flex-col items-center justify-center gap-[3px] rounded-[14px] text-[11px]", on ? "font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "text-ink-3")}>
                <Icon size={20} strokeWidth={on ? 2 : 1.75} />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
