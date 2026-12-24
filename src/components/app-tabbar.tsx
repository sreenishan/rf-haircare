"use client";

import Image from "next/image";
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

/** The patient app's menu: tabs along the bottom on phones, a green side menu on computers. */
export function AppTabBar({ name }: { name: string }) {
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/app"
      ? pathname === "/app" || pathname.startsWith("/app/visit") || pathname.startsWith("/app/ask")
      : href === "/app/more"
        ? MORE.some((m) => pathname.startsWith(m))
        : pathname.startsWith(href);
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#eddfbc] bg-[#fff] pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:flex lg:w-[236px] lg:flex-col lg:border-0 lg:bg-[linear-gradient(180deg,#164734,#103829)] lg:pb-0 lg:text-[#f1e6c6]"
    >
      <AppBrand className="hidden h-[76px] shrink-0 px-[20px] lg:flex" />
      <ul className="mx-auto grid max-w-[640px] grid-cols-5 gap-[4px] p-[6px] lg:mx-0 lg:flex lg:flex-1 lg:flex-col lg:px-[12px] lg:py-[16px]">
        {TABS.map((t) => {
          const on = active(t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-[56px] flex-col items-center justify-center gap-[3px] rounded-[12px] text-[13px] font-semibold lg:h-[46px] lg:flex-row lg:justify-start lg:gap-[12px] lg:px-[12px] lg:text-[15px] lg:focus-visible:outline-[#5df2a3]",
                  on ? "bg-[#f9ebca] text-accent lg:bg-[#5df2a3] lg:text-[#0b281c]" : "text-[#2f5242] lg:text-[#f1e6c6] lg:hover:bg-white/10 lg:hover:text-white"
                )}
              >
                <Icon size={21} strokeWidth={1.9} aria-hidden />
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="hidden truncate px-[24px] py-[20px] text-[14px] text-[#bcbba0] lg:block">{name}</p>
    </nav>
  );
}

/** The fixed RF Health mark, on the dark green. */
export function AppBrand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-[11px] leading-tight", className)}>
      <Image src="/brand/rf-logo.png" alt="" width={40} height={40} className="rounded-[7px]" />
      <div>
        <div className="text-[16px] font-bold tracking-[-0.02em] text-white">RF Health</div>
        <div className="mt-[2px] text-[13.5px] font-medium text-[#5df2a3]">Hair &amp; Scalp</div>
      </div>
    </div>
  );
}
