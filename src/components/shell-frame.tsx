"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { navIcon } from "@/components/nav-icons";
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
 * Clinic shell: white sidebar with the RF Health mark, a slim header with the
 * clinic name and the signed-in user, and a content column capped at 1440px.
 * Below 1024px the sidebar becomes a drawer.
 */
export function ShellFrame({
  nav,
  user,
  roleLabel,
  clinicName,
  flash,
  children,
}: {
  nav: NavItem[];
  user: { name: string; title: string };
  roleLabel: string;
  clinicName: string;
  flash: Flash | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = activeHref(nav, pathname);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[64px] shrink-0 items-center gap-[10px] px-[20px]">
        <Image src="/brand/rf-logo.png" alt="" width={30} height={30} className="rounded-[6px]" />
        <div className="leading-tight">
          <div className="text-[14px] font-semibold tracking-[-0.01em] text-ink">RF Health</div>
          <div className="text-[11.5px] font-medium text-accent">Hair &amp; Scalp</div>
        </div>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-[12px] py-[16px]">
        <p className="microlabel mb-[8px] px-[12px]">{roleLabel}</p>
        <ul className="flex flex-col gap-[6px]">
          {nav.map((item) => {
            const Icon = navIcon(item.icon);
            const isActive = item.href === active;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative flex h-[42px] items-center gap-[10px] rounded-[12px] px-[12px] text-[13.5px]",
                    isActive
                      ? "bg-surface font-medium text-accent shadow-[var(--shadow-raised-sm)]"
                      : "text-ink-2 hover:text-ink hover:shadow-[var(--shadow-inset-sm)]"
                  )}
                >
                  <Icon size={17} strokeWidth={1.75} className={isActive ? "text-accent" : "text-ink-3"} aria-hidden />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="flex items-center gap-[8px] px-[20px] py-[16px] text-[11.5px] text-ink-3">
        <Image src="/brand/rf-logo.png" alt="" width={16} height={16} className="rounded-[3px]" />
        A product of RF Health
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <aside data-app-sidebar className="fixed inset-y-0 left-0 z-30 hidden w-[240px] bg-surface shadow-[6px_0_20px_rgb(163_177_198/0.35)] lg:block">
        {sidebar}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button aria-label="Close navigation" className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside data-app-sidebar className="drawer-in absolute inset-y-0 left-0 w-[260px] bg-surface shadow-[var(--shadow-pop)]">
            <button
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
              className="absolute right-[10px] top-[14px] z-10 flex h-[32px] w-[32px] items-center justify-center rounded-[10px] text-ink-3 hover:shadow-[var(--shadow-inset-sm)]"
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
          className="sticky top-0 z-20 flex h-[64px] items-center gap-[12px] bg-surface/85 px-[16px] shadow-[0_8px_16px_-10px_rgb(163_177_198/0.7)] backdrop-blur sm:px-[24px]"
        >
          <button
            aria-label="Open navigation"
            onClick={() => setOpen(true)}
            className="flex h-[36px] w-[36px] items-center justify-center rounded-[10px] text-ink-2 shadow-[var(--shadow-raised-sm)] active:shadow-[var(--shadow-inset-sm)] lg:hidden"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0 flex-1 truncate text-[13px] text-ink-3">
            <span className="font-medium text-ink">{clinicName}</span>
            <span className="hidden sm:inline"> · Hair &amp; Scalp service</span>
          </div>
          <div className="flex items-center gap-[10px]">
            <Link href="/account" aria-label="My account" className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-surface text-[12px] font-semibold text-accent shadow-[var(--shadow-raised-sm)]">
              {initials(user.name)}
            </Link>
            <Link href="/account" className="hidden text-right leading-tight hover:text-accent md:block" title="My account and password">
              <div className="text-[13px] font-medium text-ink">{user.name}</div>
              <div className="text-[11.5px] text-ink-3">{roleLabel}</div>
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="flex h-[36px] items-center gap-[6px] rounded-[10px] bg-surface px-[12px] text-[12.5px] text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-accent active:shadow-[var(--shadow-inset-sm)]"
                aria-label="Sign out"
              >
                <LogOut size={15} />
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
