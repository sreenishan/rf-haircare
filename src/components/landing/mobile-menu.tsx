"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

export function MobileMenu({ links }: { links: string[][] }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="xl:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
        className="flex size-[46px] items-center justify-center rounded-full text-white hover:bg-white/10"
      >
        {open ? <X className="size-[20px]" aria-hidden /> : <Menu className="size-[20px]" aria-hidden />}
      </button>
      {open && (
        <div id="mobile-menu" className="absolute inset-x-0 top-[68px] border-b border-white/15 bg-[#04100e] p-[10px]">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block rounded-[16px] px-[18px] py-[13px] text-[16px] font-medium text-white hover:bg-white/10">
              {label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
