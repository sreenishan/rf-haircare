import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { bookOwnSession, placeOrder } from "@/app/actions/app";
import { hmLabel } from "@/lib/slots";
import { Card, CardTitle, Columns, Row, ScreenTitle, Stack } from "@/components/app-ui";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, fmtDate, fmtDateTime, inr, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions and products" };

const SLOTS = ["09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00"];

const hm = (iso: string) => new Date(iso).toTimeString().slice(0, 5);

export default async function AppShop({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const pkgs = s.packages.filter((k) => k.patientId === p.id && k.status === "active");
  const orders = s.orders.filter((o) => o.patientId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="Sessions and products" />
      <ErrorBanner message={error} />
      <Columns>
      <Stack>
      {pkgs.length === 0 && <Card><p className="text-[15.5px] text-ink-2">You have no treatment sessions booked at the moment.</p></Card>}

      {pkgs.map((k) => {
        const sessions = s.treatmentSessions.filter((x) => x.packageId === k.id);
        const done = sessions.filter((x) => x.status === "done").length;
        const next = sessions.filter((x) => x.status !== "done").sort((a, b) => a.number - b.number)[0];
        return (
          <Card key={k.id}>
            <CardTitle side={`${done} of ${k.totalSessions} done`}>{k.name}</CardTitle>
            <div className="flex gap-[6px]" aria-hidden>{Array.from({ length: k.totalSessions }, (_, i) => <i key={i} className={cn("h-[8px] flex-1 rounded-full", i < done ? "bg-accent" : "bg-[#d5e1dd]")} />)}</div>
            {next && (
              <form action={bookOwnSession} className="mt-[18px] space-y-[12px]">
                <input type="hidden" name="sessionId" value={next.id} />
                <p className="text-[15.5px]">Session {next.number} is on <b className="font-semibold">{fmtDateTime(next.scheduledAt)}</b></p>
                <div className="grid grid-cols-2 gap-[8px]">
                  <Input type="date" name="date" required min={isoDay(addDays(new Date(), 1))} max={isoDay(addDays(new Date(), 60))} defaultValue={isoDay(new Date(next.scheduledAt) > new Date() ? new Date(next.scheduledAt) : addDays(new Date(), 1))} aria-label="Date" />
                  <Select name="time" defaultValue={SLOTS.includes(hm(next.scheduledAt)) ? hm(next.scheduledAt) : "16:00"} aria-label="Time">
                    {SLOTS.map((t) => <option key={t} value={t}>{hmLabel(t)}</option>)}
                  </Select>
                </div>
                <Button type="submit" variant="secondary" className="h-[46px] w-full text-[15.5px]">Change to this time</Button>
                <p className="text-[11.5px] text-ink-3">Monday to Saturday. Please come with clean, dry hair.</p>
              </form>
            )}
          </Card>
        );
      })}

      </Stack>
      <Stack>
      {s.templates.products.length === 0 ? (
        <Card><CardTitle>Order products</CardTitle><p className="text-[15px] text-ink-2">The clinic hasn&rsquo;t added products yet.</p></Card>
      ) : (
      <Card>
        <CardTitle>Order products</CardTitle>
        <form action={placeOrder}>
          <ul className="divide-y divide-line">
            {s.templates.products.map((pr, i) => (
              <li key={pr.name} className="flex items-center gap-[12px] py-[10px]">
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] font-semibold">{pr.name}</p>
                  <p className="text-[12.5px] text-ink-3">{inr(pr.price)}</p>
                </div>
                <Select name={`q${i}`} defaultValue="0" aria-label={`Quantity of ${pr.name}`} className="w-[72px]">
                  {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
                </Select>
              </li>
            ))}
          </ul>
          <Button type="submit" className="mt-[10px] h-[48px] w-full text-[15.5px]">Place order</Button>
          <p className="mt-[6px] text-center text-[12px] text-ink-3">Collect and pay at the clinic. Only use products your doctor has advised.</p>
        </form>
      </Card>
      )}

      {orders.length > 0 && (
        <Card className="p-0">
          <h2 className="px-[18px] pb-[8px] pt-[17px] text-[18px] font-bold tracking-[-0.02em]">My orders</h2>
          <ul className="divide-y divide-[#dbe5e2]">
            {orders.map((o) => (
              <Row key={o.id} title={o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")} detail={`${fmtDate(o.createdAt)}, ${inr(o.items.reduce((a, i) => a + i.qty * i.price, 0))}`}><StatusBadge status={o.status} /></Row>
            ))}
          </ul>
        </Card>
      )}
      </Stack>
      </Columns>
    </>
  );
}
