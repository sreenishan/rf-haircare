import Link from "next/link";
import { db } from "@/lib/store";
import { KINDS, OPENED, PAGE, activityLog, type LogFilter } from "@/lib/activity";
import { Card, SoftEmpty, SoftTabs, softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtDate, fmtTime, isoDay } from "@/lib/utils";

const box = "h-[42px] w-full min-w-0 rounded-[11px] border border-[#d2c8a8] bg-[#fff] px-[12px] text-[14.5px] font-normal";

/** The owner's view of who did what, grouped by day, with older entries on the next pages. */
export async function ActivityLog({ filter }: { filter: LogFilter }) {
  const s = await db();
  const { rows, total, people } = await activityLog(filter, s.clinics.length < s.all!.clinics.length ? s.clinics.map((c) => c.id) : undefined);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const link = (change: Partial<LogFilter>) => {
    const u = new URLSearchParams({ tab: "audit" });
    Object.entries({ ...filter, page: 1, ...change }).forEach(([k, v]) => v && !(k === "page" && v === 1) && !(k === "kind" && v === "all") && u.set(k, String(v)));
    return `/compliance?${u}`;
  };
  const days = new Map<string, typeof rows>();
  for (const r of rows) {
    const d = isoDay(r.logged_at);
    days.set(d, [...(days.get(d) ?? []), r]);
  }
  const filtered = Boolean(filter.who || filter.q || filter.from || filter.to || filter.kind !== "all");

  return (
    <div className="space-y-[14px]">
      <SoftTabs label="What to show" current={filter.kind} items={KINDS.map(([key, label]) => ({ key, label, href: link({ kind: key }) }))} />
      <form action="/compliance" className="grid grid-cols-2 items-end gap-[10px] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1.2fr)_160px_160px_auto]">
        <input type="hidden" name="tab" value="audit" />
        <input type="hidden" name="kind" value={filter.kind} />
        <Label text="Patient or action" className="col-span-2 lg:col-span-1"><input key={filter.q} type="search" name="q" defaultValue={filter.q} maxLength={80} className={box} /></Label>
        <Label text="Who did it" className="col-span-2 lg:col-span-1">
          <select key={filter.who} name="who" defaultValue={filter.who} className={box}>
            <option value="">Everyone</option>
            {people.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Label>
        <Label text="From"><input key={filter.from} type="date" name="from" defaultValue={filter.from} className={box} /></Label>
        <Label text="To"><input key={filter.to} type="date" name="to" defaultValue={filter.to} className={box} /></Label>
        <div className="col-span-2 flex gap-[8px] lg:col-span-1">
          <button type="submit" className={cn(softPrimary, "max-lg:flex-1")}>Show</button>
          {filtered && <Link href="/compliance?tab=audit" className={cn(softQuiet, "bg-[#fff] max-lg:flex-1")}>Clear</Link>}
        </div>
      </form>

      <Card>
        <p className="px-[20px] py-[14px] text-[15px] text-[#2f5242]">{total.toLocaleString("en-IN")} {total === 1 ? "entry" : "entries"}. Nobody can change or delete them here.</p>
        {rows.length === 0 && <SoftEmpty title="Nothing found">Try other dates, or press Clear.</SoftEmpty>}
        {[...days].map(([day, list]) => (
          <section key={day}>
            <h2 className="border-t border-[#eddfbc] bg-[#f9ebca] px-[20px] py-[8px] text-[14.5px] font-semibold">{day === isoDay() ? "Today" : fmtDate(day)}</h2>
            <ul>
              {list.map((r) => (
                <li key={r.id} className="grid grid-cols-[74px_minmax(0,1fr)] gap-x-[12px] border-t border-[#eddfbc] px-[20px] py-[10px] text-[15px] md:grid-cols-[84px_minmax(0,190px)_minmax(0,1fr)]">
                  <span className="text-[14px] text-[#2f5242] tnum">{fmtTime(r.logged_at)}</span>
                  <span className="font-semibold [overflow-wrap:anywhere]">{r.by_name}</span>
                  <span className="min-w-0 max-md:col-start-2 [overflow-wrap:anywhere]">
                    {r.action}
                    {r.patient && <>{r.action === OPENED ? ": " : ", "}{r.patient_status === "erased" ? r.patient : <Link href={`/patients/${r.patient_id}`} className="font-semibold text-accent hover:underline">{r.patient}</Link>}</>}
                    {r.detail && <span className="block text-[14px] text-[#2f5242]">{r.detail}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-[12px] border-t border-[#eddfbc] px-[20px] py-[12px]">
            {filter.page > 1 ? <Link href={link({ page: filter.page - 1 })} className={softQuiet}>Newer</Link> : <span />}
            <span className="text-[14.5px] text-[#2f5242]">Page {filter.page} of {pages}</span>
            {filter.page < pages ? <Link href={link({ page: filter.page + 1 })} className={softQuiet}>Older</Link> : <span />}
          </nav>
        )}
      </Card>
    </div>
  );
}

const Label = ({ text, className, children }: { text: string; className?: string; children: React.ReactNode }) => (
  <label className={cn("block min-w-0 text-[14px] font-semibold", className)}><span className="mb-[5px] block">{text}</span>{children}</label>
);
