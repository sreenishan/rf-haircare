import { Download } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { PRESETS, change, readRange, report, reportCsv } from "@/lib/reports";
import { Bars, Shares } from "@/components/reports/bars";
import { PrintPage } from "@/components/reports/print-page";
import { Card, CardHead, SoftPage, SoftTabs, softQuiet } from "@/components/ui/soft";
import { cn, fmtDate, inr, pct } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports" };

/** What happened at the clinic between two dates. A doctor sees their own patients, without money. */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string; from?: string; to?: string }> }) {
  const user = await requireUser();
  // A doctor sees their own patients. Money needs the right to see billing.
  const all = user.role !== "doctor";
  const owner = all && can(user, "billing");
  const s = await db();
  const range = readRange(await searchParams);
  const d = await report(s, user, range);
  const { now, then } = d;
  const each = { day: "each day", week: "each week", month: "each month" }[d.unit];
  const dates = range.from === range.to ? fmtDate(range.from) : `${fmtDate(range.from)} to ${fmtDate(range.to)}`;
  const date = "h-[42px] min-w-0 flex-1 rounded-[11px] border border-[#d2c8a8] bg-[#fff] px-[12px] text-[14.5px] sm:w-[150px] sm:flex-none";

  return (
    <SoftPage
      title="Reports"
      text={`${dates}. ${all ? (s.clinics.length > 1 ? `All ${s.clinics.length} clinics.` : s.all!.clinics.length > 1 ? `${s.clinics[0].name}.` : "The whole clinic.") : "Your own patients."}`}
      actions={
        <div className="no-print flex flex-wrap gap-[10px]">
          <a download={`report-${range.from}-to-${range.to}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(reportCsv(range, d, owner))}`} className={cn(softQuiet, "bg-[#fff]")}><Download className="size-[18px]" aria-hidden /> Excel file</a>
          <PrintPage className={cn(softQuiet, "bg-[#fff]")} />
        </div>
      }
    >
      <div className="no-print flex flex-wrap items-center gap-[10px]">
        <SoftTabs label="Dates" current={range.key} items={PRESETS.map(([key, label]) => ({ key, label, href: `/reports?range=${key}` }))} />
        <form action="/reports" className="flex w-full flex-wrap items-center gap-[8px] sm:w-auto">
          <input key={`f${range.from}`} type="date" name="from" defaultValue={range.from} required aria-label="From" className={date} />
          <span className="text-[14.5px]">to</span>
          <input key={`t${range.to}`} type="date" name="to" defaultValue={range.to} required aria-label="To" className={date} />
          <button type="submit" className={cn(softQuiet, range.key === "custom" ? "border-accent bg-accent text-white hover:bg-accent-hover" : "bg-[#fff]")}>Show</button>
        </form>
      </div>
      {range.note && <p role="status" className="rounded-[12px] bg-[#fdf0d8] px-[14px] py-[10px] text-[15px] text-[#7d4205]">{range.note}</p>}

      <Card delay={60}>
        <dl className={cn("grid grid-cols-2 md:grid-cols-3", owner && "xl:grid-cols-6")}>
          {owner && <Figure label="Money received" value={inr(now.received)} note={change(now.received, then.received, true)} />}
          <Figure label="Visits held" value={String(now.came)} note={change(now.came, then.came)} />
          <Figure label="New patients" value={String(now.joined.length)} note={change(now.joined.length, then.joined.length)} />
          <Figure label="Did not come" value={String(now.missed)} note={change(now.missed, then.missed)} />
          <Figure label="Reviews kept" value={now.due ? `${pct(now.kept, now.due)}%` : "–"} note={now.due ? `${now.kept} of ${now.due} due` : "None were due"} />
          <Figure label="Average wait" value={d.wait.minutes === undefined ? "–" : `${d.wait.minutes} min`} note={d.wait.n ? `${d.wait.n} ${d.wait.n === 1 ? "person" : "people"} in the live queue` : "Counted by the live queue"} />
        </dl>
        <p className="border-t border-[#eddfbc] px-[20px] py-[10px] text-[14px] text-[#2f5242]">&ldquo;Before&rdquo; is {d.before.from === d.before.to ? fmtDate(d.before.from) : `${fmtDate(d.before.from)} to ${fmtDate(d.before.to)}`}, the same number of days.{owner && ` Patients still owe ${inr(d.owed)} today.`}</p>
      </Card>

      <div className={cn("grid items-start gap-[18px]", owner && "xl:grid-cols-2")}>
        <Card delay={100}>
          <CardHead title={`Visits held ${each}`} />
          {now.came ? <Bars items={d.buckets.map((b) => ({ ...b, value: b.seen }))} /> : <Nothing>Nobody was seen on these dates.</Nothing>}
        </Card>
        {owner && (
          <Card delay={140}>
            <CardHead title={`Money received ${each}`} />
            {now.received ? <Bars money items={d.buckets.map((b) => ({ ...b, value: b.money }))} /> : <Nothing>No money came in on these dates.</Nothing>}
          </Card>
        )}
      </div>

      <div className="grid items-start gap-[18px] xl:grid-cols-2">
        <Card>
          <CardHead title="Visits" />
          <Rows head={["", "Came", "Did not come", "Cancelled"]} rows={now.outcomes.map((o) => [o.kind, o.came, o.missed, o.cancelled])} />
        </Card>
        {all && (
          <Card>
            <CardHead title="By doctor" />
            {d.doctors.length ? <Rows head={["", "New patients", "Came", "Did not come"]} rows={d.doctors.map((x) => [x.name, x.joined, x.came, x.missed])} /> : <Nothing>Nobody was seen on these dates.</Nothing>}
          </Card>
        )}
        {owner && <Card><CardHead title="How patients paid" /><Shares money items={d.modes} empty="No payments on these dates." /></Card>}
        {owner && <Card><CardHead title="What the money was for" /><Shares money items={d.sources} empty="No payments on these dates." /></Card>}
        <Card><CardHead title="How new patients came" /><Shares items={d.came} empty="No new patients on these dates." /></Card>
        <Card><CardHead title="Problems of new patients" /><Shares items={d.problems.slice(0, 8)} empty="No new patient was examined yet." /></Card>
      </div>
    </SoftPage>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="-ml-px -mt-px border-l border-t border-[#eddfbc] px-[20px] py-[17px]">
      <dt className="text-[14.5px] text-[#2f5242]">{label}</dt>
      <dd className="mt-[3px] text-[27px] font-bold leading-[1.15] tracking-[-0.04em]">{value}</dd>
      <dd className="mt-[4px] text-[14px] text-[#2f5242]">{note}</dd>
    </div>
  );
}

const Nothing = ({ children }: { children: React.ReactNode }) => <p className="px-[20px] pb-[22px] text-[15px] text-[#2f5242]">{children}</p>;

function Rows({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="px-[20px] pb-[14px]">
      <table className="w-full text-[15px]">
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" className={cn("pb-[7px] align-bottom", i ? "pl-[10px] text-right" : "text-left")}>{h || <span className="sr-only">Name</span>}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r[0])} className="border-t border-[#eddfbc]">
              {r.map((v, i) => (i ? <td key={i} className="pl-[10px] text-right tnum">{v}</td> : <th key={i} scope="row" className="py-[9px] text-left font-semibold [overflow-wrap:anywhere]">{v}</th>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
