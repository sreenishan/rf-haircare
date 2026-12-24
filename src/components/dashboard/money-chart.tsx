import { inr } from "@/lib/utils";

/** Six bars, one per month. The current month shows its amount; the others show theirs on hover or focus. */
export function MoneyChart({ months }: { months: { key: string; short: string; long: string; total: number }[] }) {
  const top = Math.max(1, ...months.map((m) => m.total));
  return (
    <>
      <div className="money-bars flex h-[170px] items-stretch gap-[10px] border-b border-[#d9cead] px-[4px] pt-[28px]">
        {months.map((m, i) => {
          const h = (m.total / top) * 100;
          return (
            <div key={m.key} tabIndex={0} role="img" aria-label={`${m.long}: ${inr(m.total)}`} data-now={i === months.length - 1 || undefined} className="group relative flex flex-1 items-end justify-center rounded-[6px]">
              <span className="money-value absolute whitespace-nowrap rounded-[4px] bg-[#fff] px-[4px] text-[13px] font-semibold" style={{ bottom: `calc(${h}% + 5px)` }}>{inr(m.total)}</span>
              <span className="money-bar w-full max-w-[26px] rounded-t-[4px] bg-accent" style={{ height: `${h}%`, animationDelay: `${i * 70 + 150}ms` }} />
            </div>
          );
        })}
      </div>
      <div aria-hidden className="flex gap-[10px] px-[4px] pt-[6px] text-[13.5px] text-[#2f5242]">
        {months.map((m) => <span key={m.key} className="flex-1 text-center">{m.short}</span>)}
      </div>
    </>
  );
}
