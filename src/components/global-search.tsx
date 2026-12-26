"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, LayoutGrid, Search, UserRound, X } from "lucide-react";
import { searchClinic, type Found } from "@/app/actions/search";
import type { NavItem } from "@/lib/access";
import { cn } from "@/lib/utils";

type Hit = Omit<Found, "group"> & { group: Found["group"] | "Pages" };
const ICON = { Patients: UserRound, Visits: CalendarPlus, Pages: LayoutGrid };

/** Finds a patient, a visit or a page from anywhere. Ctrl+K or "/" jumps to it. On phones it opens over the header. */
export function GlobalSearch({ nav }: { nav: NavItem[] }) {
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const turn = useRef(0);
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ text: string; hits: Found[]; failed?: boolean }>({ text: "", hits: [] });
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(false);
  const [at, setAt] = useState(-1);

  const typed = text.trim();
  useEffect(() => {
    const mine = ++turn.current;
    if (typed.length < 2) return;
    const timer = setTimeout(async () => {
      const result = await searchClinic(typed).then((hits) => ({ hits }), () => ({ hits: [], failed: true }));
      if (mine === turn.current) setFound({ text: typed, ...result });
    }, 220);
    return () => clearTimeout(timer);
  }, [typed]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const writing = el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
      if (!((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !writing)) || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      setPhone(true);
      requestAnimationFrame(() => input.current?.focus());
    };
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) {
        setOpen(false);
        setPhone(false);
      }
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);

  const pages: Hit[] = typed.length < 2 ? [] : nav.filter((n) => n.label.toLowerCase().includes(typed.toLowerCase())).map((n) => ({ key: n.href, group: "Pages", title: n.label, text: "Open this page", href: n.href }));
  const current = found.text === typed;
  const hits: Hit[] = typed.length < 2 ? [] : [...found.hits, ...pages];
  const showing = open && typed.length > 1;

  const leave = () => {
    setOpen(false);
    setPhone(false);
    setText("");
    setAt(-1);
    input.current?.blur();
  };
  const go = (href: string) => {
    leave();
    router.push(href);
  };

  return (
    <div ref={box} className="lg:relative">
      <button
        type="button"
        aria-label="Search"
        aria-expanded={phone}
        onClick={() => {
          setPhone(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        className="flex size-[44px] items-center justify-center rounded-[10px] hover:bg-white/10 lg:hidden"
      >
        <Search size={20} />
      </button>
      <div className={cn("absolute inset-x-0 top-0 z-10 h-[64px] items-center gap-[4px] bg-[#164734] px-[12px] lg:static lg:flex lg:h-auto lg:bg-transparent lg:px-0", phone ? "flex" : "hidden")}>
        <div className="relative min-w-0 flex-1 lg:w-[clamp(280px,30vw,440px)]">
          <Search className="pointer-events-none absolute left-[13px] top-1/2 size-[18px] -translate-y-1/2 text-[#2f5242]" aria-hidden />
          <input
            ref={input}
            role="combobox"
            type="text"
            inputMode="search"
            autoComplete="off"
            spellCheck={false}
            maxLength={60}
            aria-label="Search patients, visits, diagnoses and pages"
            aria-expanded={showing}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={showing && hits[at] ? `${id}-${at}` : undefined}
            placeholder="Search patients, visits, diagnoses"
            value={text}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
              setAt(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") leave();
              else if (e.key === "Tab") setOpen(false);
              else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && hits.length) {
                e.preventDefault();
                const n = hits.length;
                setAt((i) => (e.key === "ArrowDown" ? (i + 1) % n : i <= 0 ? n - 1 : i - 1));
              } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                // Before the answer is in, Enter must not open an older result.
                const hit = hits[at] ?? (current && hits.length === 1 ? hits[0] : undefined);
                if (hit) go(hit.href);
                else if (typed) go(`/patients?status=all&q=${encodeURIComponent(typed)}`);
              }
            }}
            className="h-[42px] w-full rounded-[12px] border border-[#d2c8a8] bg-[#fff] pl-[40px] pr-[58px] text-[15px] text-[#0c291d] outline-none placeholder:text-[#4c6152] focus:border-accent focus:ring-1 focus:ring-accent"
          />
          {!text && <kbd aria-hidden className="pointer-events-none absolute right-[11px] top-1/2 hidden -translate-y-1/2 rounded-[6px] bg-[#f9ebca] px-[7px] py-[2px] font-sans text-[12.5px] text-[#2f5242] lg:block">Ctrl K</kbd>}
        </div>
        <button type="button" aria-label="Close search" onClick={leave} className="flex size-[44px] shrink-0 items-center justify-center rounded-[10px] text-white hover:bg-white/10 lg:hidden"><X size={20} /></button>
      </div>

      {showing && (
        <div className="absolute inset-x-[10px] top-[62px] z-20 max-h-[min(70dvh,520px)] overflow-y-auto rounded-[16px] border border-[#eddfbc] bg-[#fff] py-[6px] text-left text-[#0c291d] shadow-[0_18px_50px_rgb(12_41_29/0.2)] lg:inset-x-0 lg:top-[50px]">
          <ul id={`${id}-list`} role="listbox" aria-label="Results">
            {hits.map((h, i) => {
              const Icon = ICON[h.group];
              return (
                <li key={h.key} role="presentation">
                  {h.group !== hits[i - 1]?.group && <p role="presentation" className="px-[16px] pb-[4px] pt-[9px] text-[13.5px] font-semibold text-[#2f5242]">{h.group}</p>}
                  <a
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === at}
                    tabIndex={-1}
                    href={h.href}
                    ref={i === at ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                    onPointerMove={() => i !== at && setAt(i)}
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                      e.preventDefault();
                      go(h.href);
                    }}
                    className={cn("mx-[6px] flex items-center gap-[12px] rounded-[11px] px-[10px] py-[9px]", i === at && "bg-[#f9ebca]")}
                  >
                    <span aria-hidden className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-[#f4e6c4] text-[#123b2b]"><Icon size={18} /></span>
                    <span className="min-w-0"><b className="block truncate text-[15px] font-semibold">{h.title}</b><span className="block truncate text-[14px] text-[#2f5242]">{h.text}</span></span>
                  </a>
                </li>
              );
            })}
          </ul>
          {!hits.length && <p role="status" className="px-[16px] py-[14px] text-[15px] text-[#2f5242]">{!current ? "Searching…" : found.failed ? "The search did not work. Try again." : `Nothing found for “${typed}”.`}</p>}
        </div>
      )}
    </div>
  );
}
