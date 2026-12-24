import { redirect } from "next/navigation";
import { q } from "@/lib/pg";
import { requireUser } from "@/lib/auth";
import { CAN, landingFor } from "@/lib/access";
import { setDemoContacted } from "@/app/actions/demo";
import { Card, CardHead, Initials, SoftEmpty, SoftPage, softPrimary, softQuiet } from "@/components/ui/soft";
import { cn, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demo Requests" };

type Row = { id: string; name: string; clinic: string; mobile: string; email: string | null; city: string; message: string; created_at: Date; contacted_at: Date | null };

export default async function DemoRequestsPage() {
  const me = await requireUser();
  if (!CAN.demoRequests.includes(me.role)) redirect(landingFor(me.role));
  const rows = await q<Row>(
    `SELECT id, name, clinic, mobile, email, city, message, created_at, contacted_at FROM demo_requests
      ORDER BY contacted_at IS NOT NULL, created_at DESC LIMIT 200`
  );
  const fresh = rows.filter((r) => !r.contacted_at);
  const done = rows.filter((r) => r.contacted_at);

  return (
    <SoftPage title="Demo requests" text="Clinics that asked for a demo on the website.">
      <Card delay={60}>
        <CardHead title="New" tag={fresh.length ? String(fresh.length) : undefined} />
        {fresh.length ? <List rows={fresh} /> : <SoftEmpty title="No new requests">Requests from the demo form on the website show here.</SoftEmpty>}
      </Card>
      {done.length > 0 && (
        <Card delay={120}>
          <CardHead title="Contacted" tag={String(done.length)} />
          <List rows={done} />
        </Card>
      )}
    </SoftPage>
  );
}

function List({ rows }: { rows: Row[] }) {
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-x-[14px] gap-y-[12px] border-t border-[#eddfbc] px-[15px] py-[14px] sm:px-[20px]">
          <Initials name={r.clinic} className="self-start" />
          <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
            <p className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{r.clinic}</p>
            <p className="text-[14px] text-[#2f5242] [overflow-wrap:anywhere]">{r.name}{r.city && `, ${r.city}`}</p>
            <p className="mt-[4px] flex flex-wrap gap-x-[16px] text-[15px] font-semibold text-accent [overflow-wrap:anywhere]">
              <a href={`tel:+91${r.mobile}`} className="hover:underline">{r.mobile}</a>
              {r.email && <a href={`mailto:${r.email}`} className="hover:underline">{r.email}</a>}
            </p>
            {r.message && <p className="mt-[6px] whitespace-pre-line text-[15px] [overflow-wrap:anywhere]">{r.message}</p>}
            <p className="mt-[4px] text-[14px] text-[#2f5242]">Asked {fmtDateTime(r.created_at.toISOString())}{r.contacted_at && `, contacted ${fmtDateTime(r.contacted_at.toISOString())}`}</p>
          </div>
          <form action={setDemoContacted} className="max-sm:w-full">
            <input type="hidden" name="requestId" value={r.id} />
            <input type="hidden" name="done" value={r.contacted_at ? "0" : "1"} />
            <button type="submit" className={cn(r.contacted_at ? softQuiet : softPrimary, "max-sm:w-full")}>{r.contacted_at ? "Move back to new" : "Contacted"}</button>
          </form>
        </li>
      ))}
    </ul>
  );
}
