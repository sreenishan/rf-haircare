import { cn, inr } from "@/lib/utils";

/** One bar per day, week or month. Hover or focus shows the number; the tallest bar always shows its own. */
export function Bars({ items, money }: { items: { key: string; label: string; long: string; value: number }[]; money?: boolean }) {
  const top = Math.max(1, ...items.map((i) => i.value));
  const best = items.reduce((b, x, i) => (x.value > items[b].value ? i : b), 0);
  // Labels would touch when there are many bars, so only some are written.
  const every = Math.ceil(items.length / 12);
  const show = (v: number) => (money ? inr(v) : String(v));
  const tight = items.length > 14;
  return (
    <div className="px-[20px] pb-[18px]">
      <div className={cn("money-bars flex h-[180px] items-stretch border-b border-[#d9cead] pt-[28px]", tight ? "gap-[2px]" : "gap-[8px]")}>
        {items.map((m, i) => {
          const h = (m.value / top) * 100;
          const side = i < items.length * 0.12 ? "left-0" : i >= items.length * 0.88 ? "right-0" : "left-1/2 -translate-x-1/2";
          return (
            <div key={m.key} tabIndex={0} role="img" aria-label={`${m.long}: ${show(m.value)}`} title={`${m.long}: ${show(m.value)}`} data-now={(i === best && m.value > 0) || undefined} className="relative flex min-w-0 flex-1 items-end justify-center rounded-[6px]">
              <span className={cn("money-value pointer-events-none absolute whitespace-nowrap rounded-[4px] bg-[#fff] px-[4px] text-[13px] font-semibold", side)} style={{ bottom: `calc(${h}% + 5px)` }}>{show(m.value)}</span>
              <span className="money-bar w-full max-w-[26px] rounded-t-[4px] bg-accent" style={{ height: `${h}%`, animationDelay: `${Math.min(i * 30, 500)}ms` }} />
            </div>
          );
        })}
      </div>
      <div aria-hidden className={cn("flex pt-[6px] text-[13px] text-[#2f5242]", tight ? "gap-[2px]" : "gap-[8px]")}>
        {items.map((m, i) => <span key={m.key} className={cn("flex min-w-0 flex-1 justify-center whitespace-nowrap", items.length > 7 && (i / every) % 2 !== 0 && "max-sm:invisible")}>{i % every === 0 ? m.label : ""}</span>)}
      </div>
    </div>
  );
}

/** A short list with a bar behind each amount. */
export function Shares({ items, money, empty }: { items: { label: string; value: number }[]; money?: boolean; empty: string }) {
  const total = items.reduce((a, i) => a + i.value, 0);
  if (!total) return <p className="px-[20px] pb-[22px] text-[15px] text-[#2f5242]">{empty}</p>;
  return (
    <ul className="grid gap-[13px] px-[20px] pb-[20px]">
      {items.map((i) => (
        <li key={i.label}>
          <p className="flex justify-between gap-[12px] text-[15px]"><span className="min-w-0 [overflow-wrap:anywhere]">{i.label}</span><b className="shrink-0 tnum">{money ? inr(i.value) : i.value} <span className="font-normal text-[#2f5242]">({Math.round((i.value / total) * 100)}%)</span></b></p>
          <div aria-hidden className="mt-[5px] h-[7px] overflow-hidden rounded-full bg-[#f4e6c4]"><div className="h-full rounded-full bg-accent" style={{ width: `${(i.value / total) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
