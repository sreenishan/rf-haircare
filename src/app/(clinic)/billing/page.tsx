import Link from "next/link";
import { Check } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { moneyByMonth } from "@/lib/day";
import { dashboardMetrics, packagePaid, packageSessionsDone, patientById } from "@/lib/hair";
import { updateOrder } from "@/app/actions/billing";
import { CollectOrder, TakePayment } from "@/components/billing/pay-panel";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { Card, CardHead, Initials, SoftEmpty, SoftPage } from "@/components/ui/soft";
import { StatusBadge } from "@/components/ui/badge";
import { cn, fmtDate, fmtDateTime, inr, isoDay, pct } from "@/lib/utils";
import type { ProductOrder } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Packages & billing" };

const row = "flex flex-wrap items-center gap-x-[15px] gap-y-[12px] border-t border-[#dbe5e2] px-[15px] py-[15px] sm:px-[20px]";
const totalOf = (o: ProductOrder) => o.items.reduce((a, i) => a + i.qty * i.price, 0);
const itemsOf = (o: ProductOrder) => o.items.map((i) => `${i.qty} × ${i.name}`).join(", ");

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const user = await requireUser();
  const all = (await searchParams).show === "all";
  const s = await db();
  const money = dashboardMetrics(s).revenue;
  const month = moneyByMonth(s).at(-1)!;
  const today = isoDay();
  const paidToday = s.packages.flatMap((k) => k.payments).filter((p) => isoDay(new Date(p.paidAt)) === today).reduce((a, p) => a + p.amount, 0);
  const canPay = CAN.billing.includes(user.role);

  const packages = s.packages
    .filter((k) => k.status !== "cancelled" && patientById(s, k.patientId)?.status !== "erased")
    .map((k) => ({ k, p: patientById(s, k.patientId)!, paid: packagePaid(k), due: k.price - packagePaid(k) }))
    .sort((a, b) => b.due - a.due || b.k.createdAt.localeCompare(a.k.createdAt));
  const unpaid = packages.filter((x) => x.due > 0);
  const shown = all ? packages : unpaid;
  const owing = new Set(unpaid.map((x) => x.p.id)).size;

  const orders = s.orders.filter((o) => patientById(s, o.patientId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const open = orders.filter((o) => o.status === "placed" || o.status === "ready");
  const finished = orders.filter((o) => o.status === "collected" || o.status === "cancelled").reverse();

  return (
    <SoftPage title="Packages and billing" text="Take payments and hand over product orders.">
      <section className="card-in grid gap-[22px] rounded-[20px] bg-[linear-gradient(165deg,#04100e,#0b2b26)] p-[20px] text-white sm:px-[28px] sm:py-[24px] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:items-center xl:gap-[34px]">
        <div>
          <h2 className="text-[15px] text-[#b7d2ca]">Money to collect</h2>
          <p className="mb-[16px] mt-[3px] text-[38px] font-bold leading-[1.05] tracking-[-0.05em] tnum sm:text-[46px]">{inr(money.outstanding)}</p>
          <Bar paid={money.packages} of={money.packages + money.outstanding} dark />
          <p className="mt-[9px] flex flex-wrap justify-between gap-x-[16px] text-[14.5px] text-[#d5e7e1]">
            <span>{inr(money.packages)} received for packages</span>
            <span>{owing === 0 ? "Everyone has paid" : `${owing} ${owing === 1 ? "patient" : "patients"} still to pay`}</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-[20px] gap-y-[16px] xl:border-l xl:border-white/15 xl:pl-[30px]">
          {[["Package payments today", paidToday], [`Received in ${month.long}`, month.total], ["Products, all time", money.products], ["For each patient", money.perPatient]].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[14px] text-[#b7d2ca]">{label}</dt>
              <dd className="mt-[2px] text-[22px] font-bold tracking-[-0.03em] tnum">{inr(Number(value))}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card delay={60}>
          <div className="flex items-center justify-between gap-[12px] px-[20px] pb-[12px] pt-[18px]">
            <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">{all ? "All packages" : "Still have to pay"}</h2>
            {packages.length > 0 && <Link href={all ? "/billing" : "/billing?show=all"} scroll={false} className="shrink-0 text-[14.5px] font-semibold text-accent hover:underline">{all ? "Only unpaid" : "Show all"}</Link>}
          </div>
          {packages.length === 0 ? (
            <SoftEmpty title="No packages sold yet">Sell one from a patient&rsquo;s Sessions tab. It shows here until it is paid.</SoftEmpty>
          ) : shown.length === 0 ? (
            <SoftEmpty title="Everyone has paid">New packages show here until they are paid in full.</SoftEmpty>
          ) : (
            <ul>
              {shown.map(({ k, p, paid, due }) => (
                <li key={k.id} className={row}>
                  <Initials name={p.name} />
                  <div className="min-w-0 flex-1 basis-[50%] sm:basis-0">
                    <Link href={`/patients/${p.id}/sessions`} className="text-[15.5px] font-semibold hover:text-accent">{p.name}</Link>
                    <p className="text-[14px] text-[#48605b]">{k.name}, {packageSessionsDone(s, k.id)} of {k.totalSessions} done</p>
                    <div className="mt-[8px] max-w-[280px]"><Bar paid={paid} of={k.price} /></div>
                    <p className="mt-[6px] text-[14px] text-[#48605b]">Sold {fmtDate(k.createdAt)}, <Link href={`/print/invoice/${k.id}`} className="font-semibold text-accent hover:underline">invoice {k.invoiceNo}</Link></p>
                  </div>
                  {due > 0 ? (
                    <>
                      <p className="self-start text-right sm:self-auto"><b className="text-[18px] tracking-[-0.02em] tnum">{inr(due)}</b><span className="block text-[14px] text-[#48605b]">of {inr(k.price)}</span></p>
                      {canPay && <TakePayment packageId={k.id} patient={p.name} name={k.name} due={due} payments={k.payments.map((x) => ({ id: x.id, text: `${fmtDate(x.paidAt)}, ${x.mode}`, amount: x.amount }))} className="max-sm:w-full" />}
                    </>
                  ) : (
                    <p className="inline-flex items-center gap-[6px] rounded-full bg-[#e3f5ee] px-[11px] py-[4px] text-[13px] font-semibold text-[#0a5a48]"><Check className="size-[15px]" aria-hidden />{inr(k.price)} paid</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card delay={120}>
          <CardHead title="Product orders" tag={open.length ? `${open.length} open` : undefined} />
          {open.length === 0 ? (
            <SoftEmpty title="No open orders">Patients order products in the app. New orders show here.</SoftEmpty>
          ) : (
            <ul>
              {open.map((o) => {
                const p = patientById(s, o.patientId)!;
                return (
                  <li key={o.id} className={row}>
                    <div className="min-w-0 flex-1 basis-[60%] sm:basis-0">
                      <Link href={`/patients/${p.id}`} className="text-[15.5px] font-semibold hover:text-accent">{p.name}</Link>
                      <p className="text-[14px] text-[#48605b]">{itemsOf(o)}</p>
                      <p className="text-[14px] text-[#48605b]"><b className="text-[#0d2421] tnum">{inr(totalOf(o))}</b>, ordered {fmtDateTime(o.createdAt)}</p>
                    </div>
                    {canPay && (o.status === "placed" ? (
                      <div className="flex gap-[8px] max-sm:w-full max-sm:[&>form]:flex-1">
                        <SendForm action={updateOrder} hidden={{ orderId: o.id, status: "ready" }} submit="Mark ready" tone="quiet" buttonClass="h-[42px] w-full text-[14.5px]" />
                        <SidePanel title={`Cancel the order for ${p.name}?`} note={`${itemsOf(o)}, ${inr(totalOf(o))}`} button="Cancel" label={`Cancel the order for ${p.name}`} className="h-[42px] rounded-[11px] px-[10px] text-[14.5px] font-semibold text-[#48605b] hover:bg-[#eaf0ee]">
                          <p className="mb-[16px]">The patient sees in the app that it was cancelled. You can&rsquo;t open it again, but they can order again.</p>
                          <SendForm action={updateOrder} hidden={{ orderId: o.id, status: "cancelled" }} submit="Cancel the order" tone="danger" />
                        </SidePanel>
                      </div>
                    ) : (
                      <CollectOrder orderId={o.id} patient={p.name} items={itemsOf(o)} total={totalOf(o)} className="max-sm:w-full" />
                    ))}
                  </li>
                );
              })}
            </ul>
          )}
          {finished.length > 0 && (
            <details className="border-t border-[#dbe5e2]">
              <summary className="cursor-pointer px-[20px] py-[14px] text-[14.5px] font-semibold text-accent hover:underline">Finished orders ({finished.length})</summary>
              <ul>
                {finished.map((o) => (
                  <li key={o.id} className={cn(row, "py-[12px]")}>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold">{patientById(s, o.patientId)!.name}</p>
                      <p className="text-[14px] text-[#48605b]">{itemsOf(o)}, {fmtDate(o.createdAt)}</p>
                    </div>
                    <p className="text-right"><b className="tnum">{inr(totalOf(o))}</b><span className="mt-[3px] block"><StatusBadge status={o.status} label={o.paidMode ? `Paid by ${o.paidMode}` : undefined} /></span></p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Card>
      </div>
    </SoftPage>
  );
}

function Bar({ paid, of, dark }: { paid: number; of: number; dark?: boolean }) {
  return (
    <span role="img" aria-label={`${pct(paid, of)}% paid`} className={cn("block overflow-hidden rounded-full", dark ? "h-[16px] bg-white/15" : "h-[10px] bg-[#dfe8e5]")}>
      <span className={cn("pay-bar block h-full rounded-full", dark ? "bg-[#5df2a3]" : "bg-accent")} style={{ width: `${pct(paid, of)}%` }} />
    </span>
  );
}
