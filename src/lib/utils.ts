import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type DateLike = Date | string | null | undefined;

function toDate(d: DateLike): Date | null {
  if (!d) return null;
  const v = typeof d === "string" ? new Date(d.length === 10 ? `${d}T00:00:00` : d) : d;
  return Number.isNaN(v.getTime()) ? null : v;
}

/** 09 Aug 2026 */
export function fmtDate(d: DateLike): string {
  const v = toDate(d);
  if (!v) return "–";
  return v.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** 09 Aug */
export function fmtDay(d: DateLike): string {
  const v = toDate(d);
  if (!v) return "–";
  return v.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

/** 4:35 pm */
export function fmtTime(d: DateLike): string {
  const v = toDate(d);
  if (!v) return "–";
  return v.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
}

/** 09 Aug 2026, 4:35 pm */
export function fmtDateTime(d: DateLike): string {
  const v = toDate(d);
  if (!v) return "–";
  return `${fmtDate(v)}, ${fmtTime(v)}`;
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date | string, n: number): Date {
  const v = toDate(d) ?? new Date();
  const r = new Date(v);
  r.setDate(r.getDate() + n);
  return r;
}

/** Whole days from a to b (b - a), by calendar date. */
export function daysBetween(a: DateLike, b: DateLike): number {
  const x = toDate(a);
  const y = toDate(b);
  if (!x || !y) return 0;
  const ux = Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  const uy = Date.UTC(y.getFullYear(), y.getMonth(), y.getDate());
  return Math.round((uy - ux) / 86_400_000);
}

/** Integer rupees, Indian grouping: ₹1,25,000 */
export function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export function pct(n: number, d: number): number {
  return d > 0 ? Math.round((n / d) * 100) : 0;
}

export const SEX_LABEL: Record<string, string> = { M: "Male", F: "Female", O: "Other" };

export function ageSex(age: number, sex: string): string {
  return `${age} / ${sex}`;
}

export function initials(name: string): string {
  return name
    .replace(/^(Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function num(fd: FormData, key: string): number {
  const n = Number(str(fd, key));
  return Number.isFinite(n) ? n : NaN;
}
