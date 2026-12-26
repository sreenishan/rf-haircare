import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { bookOwnSession, placeOrder } from "@/app/actions/app";
import { Card, ScreenTitle, SectionLabel } from "@/components/app-ui";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, fmtDate, fmtDateTime, inr, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions and refills" };

const SLOTS = ["09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00"];

export default async function AppShop({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const pkgs = s.packages.filter((k) => k.patientId === p.id && k.status === "active");
  const orders = s.orders.filter((o) => o.patientId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <ScreenTitle title="Sessions and refills" subtitle="Book your next session and reorder the products your clinic sells." />
      <ErrorBanner message={error} />

      {pkgs.map((k) => {
        const sessions = s.treatmentSessions.filter((x) => x.packageId === k.id);
        const done = sessions.filter((x) => x.status === "done").length;
        const next = sessions.filter((x) => x.status !== "done").sort((a, b) => a.number - b.number)[0];
        return (
          <Card key={k.id} className="mb-[12px]">
            <p className="text-[15px] font-semibold">{k.name}</p>
            <p className="text-[12.5px] text-ink-3">{done} of {k.totalSessions} sessions done</p>
            {next && (
              <form action={bookOwnSession} className="mt-[12px] space-y-[8px] border-t border-line pt-[12px]">
                <input type="hidden" name="sessionId" value={next.id} />
                <p className="text-[13.5px]">Session {next.number}: <span className="font-medium">{fmtDateTime(next.scheduledAt)}</span></p>
                <div className="grid grid-cols-2 gap-[8px]">
                  <Input type="date" name="date" required min={isoDay(addDays(new Date(), 1))} max={isoDay(addDays(new Date(), 60))} defaultValue={isoDay(new Date(next.scheduledAt) > new Date() ? new Date(next.scheduledAt) : addDays(new Date(), 1))} aria-label="Date" />
                  <Select name="time" defaultValue="16:00" aria-label="Time">
                    {SLOTS.map((t) => <option key={t}>{t}</option>)}
                  </Select>
                </div>
                <Button type="submit" variant="secondary" className="w-full">Book this time</Button>
                <p className="text-[11.5px] text-ink-3">Clinic hours Monday to Saturday. Please arrive with clean, dry hair.</p>
              </form>
            )}
          </Card>
        );
      })}

      <SectionLabel>Reorder products</SectionLabel>
      {s.templates.products.length === 0 ? (
        <Card><p className="text-[13.5px] text-ink-2">The clinic hasn&rsquo;t listed products for reorder yet.</p></Card>
      ) : (
      <Card>
        <form action={placeOrder}>
          <ul className="divide-y divide-line">
            {s.templates.products.map((pr, i) => (
              <li key={pr.name} className="flex items-center gap-[12px] py-[10px]">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px]">{pr.name}</p>
                  <p className="text-[12.5px] text-ink-3">{inr(pr.price)}</p>
                </div>
                <Select name={`q${i}`} defaultValue="0" aria-label={`Quantity of ${pr.name}`} className="w-[72px]">
                  {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              </li>
            ))}
          </ul>
          <Button type="submit" className="mt-[10px] w-full">Place order</Button>
          <p className="mt-[6px] text-center text-[12px] text-ink-3">Collect and pay at the clinic. Only use products your doctor has advised.</p>
        </form>
      </Card>
      )}

      {orders.length > 0 && (
        <>
          <SectionLabel>Your orders</SectionLabel>
          <Card className="divide-y divide-line p-0">
            {orders.map((o) => (
              <div key={o.id} className="flex items-start justify-between gap-[8px] px-[16px] py-[12px]">
                <div className="min-w-0">
                  <p className="text-[13.5px]">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
                  <p className="text-[12px] text-ink-3">{fmtDate(o.createdAt)} · {inr(o.items.reduce((a, i) => a + i.qty * i.price, 0))}</p>
                </div>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
