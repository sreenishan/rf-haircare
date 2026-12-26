"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { navIcon } from "@/components/nav-icons";
import { GlobalSearch } from "@/components/global-search";
import { ClinicSwitch } from "@/components/clinic-switch";
import { Toaster } from "@/components/toaster";
import { signOut } from "@/app/actions/auth";
import type { NavItem } from "@/lib/access";
import type { Flash } from "@/lib/flash";
import { cn, initials } from "@/lib/utils";

function activeHref(items: NavItem[], pathname: string) {
  let best: NavItem | undefined;
  for (const i of items) {
    if ((pathname === i.href || pathname.startsWith(i.href + "/")) && i.href.length > (best?.href.length ?? 0)) best = i;
  }
  return best?.href;
}

/**
 * Clinic shell: dark green sidebar with the RF Health mark, a slim header with the
 * clinic name and the signed-in user, and a content column capped at 1440px.
 * Below 1024px the sidebar becomes a drawer.
 */
export function ShellFrame({
  nav,
  user,
  roleLabel,
  clinics,
  clinicId,
  flash,
  children,
}: {
  nav: NavItem[];
  user: { name: string; title: string };
  roleLabel: string;
  /** The clinics this person works at, and the one they look at (none = all of them). */
  clinics: { id: number; name: string }[];
  clinicId?: number;
  flash: Flash | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = activeHref(nav, pathname);

  const sidebar = (
    <div className="flex h-full flex-col bg-[linear-gradient(180deg,#164734,#103829)] text-[#f1e6c6] [&_a:focus-visible]:outline-[#5df2a3]">
      <div className="flex h-[76px] shrink-0 items-center gap-[11px] px-[20px]">
        <Image src="/brand/rf-logo.png" alt="" width={40} height={40} className="rounded-[7px]" />
        <div className="leading-tight">
          <div className="text-[16px] font-bold tracking-[-0.02em] text-white">RF Health</div>
          <div className="mt-[2px] text-[13.5px] font-medium text-[#5df2a3]">Hair &amp; Scalp</div>
        </div>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-[12px] py-[16px]">
        <p className="mb-[8px] px-[12px] text-[13px] text-[#bcbba0]">{roleLabel}</p>
        <ul className="flex flex-col gap-[3px]">
          {nav.map((item) => {
            const Icon = navIcon(item.icon);
            const isActive = item.href === active;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex h-[44px] items-center gap-[10px] whitespace-nowrap rounded-[11px] px-[12px] text-[14.5px]",
                    isActive
                      ? "bg-[#5df2a3] font-semibold text-[#0b281c]"
                      : "font-medium hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon size={19} strokeWidth={1.9} aria-hidden />
                  {item.label}
                  {item.count && (
                    <span className={cn("ml-auto min-w-[24px] rounded-full px-[7px] py-[1px] text-center text-[13px] font-bold", isActive ? "bg-[#144331]/15" : "bg-white/15 text-white")}>
                      {item.count}<span className="sr-only"> waiting</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center gap-[8px] px-[20px] py-[16px] text-[13px] text-[#bcbba0]">
        <Image src="/brand/rf-logo.png" alt="" width={16} height={16} className="rounded-[3px]" />
        A product of RF Health
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside data-app-sidebar className="fixed inset-y-0 left-0 z-30 hidden w-[240px] lg:block">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button aria-label="Close navigation" className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} />
          <aside data-app-sidebar className="drawer-in absolute inset-y-0 left-0 w-[272px] shadow-[0_0_40px_rgb(0_0_0/0.4)]">
            <button
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
              className="absolute right-[10px] top-[16px] z-10 flex size-[44px] items-center justify-center rounded-[10px] text-white hover:bg-white/10"
            >
              <X size={18} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
      <div className="lg:pl-[240px]">
        <header
          data-app-header
          className="sticky top-0 z-20 flex h-[64px] items-center gap-[12px] bg-[#164734] px-[16px] text-white sm:px-[24px] lg:bg-surface/85 lg:text-ink lg:backdrop-blur"
        >
          <button
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
            className="-ml-[8px] flex size-[44px] items-center justify-center rounded-[10px] hover:bg-white/10 lg:hidden"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1 truncate text-[14px] text-[#d7d0b3] lg:text-ink-3">
            {clinics.length > 1 ? <ClinicSwitch clinics={clinics} current={clinicId} /> : (
              <>
                <span className="font-semibold text-white lg:text-ink">{clinics[0]?.name ?? "No clinic yet"}</span>
                <span className="hidden sm:inline"> · Hair &amp; Scalp service</span>
              </>
            )}
          </div>
          <GlobalSearch nav={nav} />
          <div className="flex items-center gap-[10px]">
            <Link href="/account" aria-label="My account" className="flex size-[40px] items-center justify-center rounded-full bg-white/15 text-[13px] font-bold lg:bg-[#efe1bf] lg:text-[#123b2b]">
              {initials(user.name)}
            </Link>
            <Link href="/account" className="hidden text-right leading-tight hover:text-accent md:block" title="My account and password">
              <div className="text-[14px] font-semibold">{user.name}</div>
              <div className="text-[13px] text-[#d7d0b3] lg:text-ink-3">{roleLabel}</div>
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="flex h-[40px] items-center gap-[7px] rounded-[10px] border border-white/25 px-[12px] text-[14px] font-medium hover:bg-white/10 lg:border-[#d2c8a8] lg:hover:bg-[#f9ebca]"
                aria-label="Sign out"
              >
                <LogOut size={17} aria-hidden />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-[16px] py-[20px] sm:px-[24px] sm:py-[28px] min-[1800px]:max-w-[1680px] min-[1800px]:px-[36px] min-[2200px]:max-w-[1920px]">{children}</main>
      </div>
      <Toaster flash={flash} />
    </div>
  );
}
