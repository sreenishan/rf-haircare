import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { dashboardMetrics, packagePaid, packageSessionsDone, patientById } from "@/lib/hair";
import { recordPayment, updateOrder } from "@/app/actions/billing";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/field";
import { Table, TBody, TD, TDCode, TH, THead, TR } from "@/components/ui/table";
import { ErrorBanner } from "@/components/form-bits";
import { cn, fmtDate, fmtDateTime, inr } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Packages & billing" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const user = await requireUser();
  const { tab = "packages", error } = await searchParams;
  const s = await db();
  const m = dashboardMetrics(s);
  const canPay = CAN.billing.includes(user.role);
  const pkgs = s.packages.filter((k) => k.status !== "cancelled" && patientById(s, k.patientId)?.status !== "erased").sort((a, b) => (b.price - packagePaid(b)) - (a.price - packagePaid(a)) || b.createdAt.localeCompare(a.createdAt));
  const orders = s.orders.filter((o) => patientById(s, o.patientId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const openOrders = orders.filter((o) => o.status === "placed" || o.status === "ready").length;

  return (
    <>
      <PageHeader title="Packages & billing" subtitle="Session packages with part payments, and product orders placed from the patient app." />
      <ErrorBanner message={error} />
      <section className="mb-[20px] grid gap-[12px] sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Package payments received", inr(m.revenue.packages)],
          ["Outstanding on packages", inr(m.revenue.outstanding)],
          ["Product sales collected", inr(m.revenue.products)],
          ["Revenue per hair patient", inr(m.revenue.perPatient)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-[12px] border border-line bg-white px-[18px] py-[14px] shadow-[var(--shadow-card)]">
            <p className="text-[12.5px] text-ink-2">{l}</p>
            <p className="mt-[6px] text-[22px] font-semibold tnum">{v}</p>
          </div>
        ))}
      </section>
      <div className="mb-[16px] flex gap-[6px]">
        {[["packages", "Packages"], ["orders", `Product orders (${openOrders} open)`]].map(([k, l]) => (
          <Link key={k} href={`/billing?tab=${k}`} className={cn("rounded-[8px] border px-[12px] py-[7px] text-[13px]", tab === k ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink")}>{l}</Link>
        ))}
      </div>

      {tab === "orders" ? (
        <Panel bodyClassName="p-0">
          {orders.length === 0 ? (
            <EmptyState title="No orders" message="Patients reorder products the clinic sells from the app." />
          ) : (
            <Table>
              <THead><tr><TH>Placed</TH><TH>Patient</TH><TH>Items</TH><TH numeric>Total</TH><TH>Status</TH><TH className="text-right">Action</TH></tr></THead>
              <TBody>
                {orders.map((o) => {
                  const p = patientById(s, o.patientId)!;
                  const total = o.items.reduce((a, i) => a + i.qty * i.price, 0);
                  return (
                    <TR key={o.id}>
                      <TD className="whitespace-nowrap">{fmtDateTime(o.createdAt)}</TD>
                      <TD><Link href={`/patients/${p.id}`} className="font-medium hover:text-accent">{p.name}</Link></TD>
                      <TD className="min-w-[220px] whitespace-normal text-ink-2">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</TD>
                      <TD numeric>{inr(total)}</TD>
                      <TD><StatusBadge status={o.status} />{o.paidMode && <div className="text-[11.5px] text-ink-3">Paid by {o.paidMode}</div>}</TD>
                      <TD className="text-right">
                        {canPay && o.status === "placed" && (
                          <div className="flex justify-end gap-[6px]">
                            <form action={updateOrder}><input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="status" value="cancelled" /><button className="h-[30px] rounded-[8px] px-[10px] text-[12.5px] text-ink-3 hover:bg-surface-2">Cancel</button></form>
                            <form action={updateOrder}><input type="hidden" name="orderId" value={o.id} /><input type="hidden" name="status" value="ready" /><button className="h-[30px] rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover">Mark ready</button></form>
                          </div>
                        )}
                        {canPay && o.status === "ready" && (
                          <form action={updateOrder} className="flex justify-end gap-[6px]">
                            <input type="hidden" name="orderId" value={o.id} />
                            <input type="hidden" name="status" value="collected" />
                            <Select name="mode" defaultValue="UPI" aria-label="Paid by" className="h-[30px] w-[90px] text-[12.5px]"><option>UPI</option><option>Cash</option><option>Card</option></Select>
                            <button className="h-[30px] rounded-[8px] bg-accent px-[12px] text-[12.5px] font-medium text-white hover:bg-accent-hover">Collected</button>
                          </form>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Panel>
      ) : (
        <Panel bodyClassName="p-0">
          {pkgs.length === 0 ? (
            <EmptyState title="No packages sold" message="Sell a package from a patient's Sessions & packages tab." />
          ) : (
            <Table>
              <THead><tr><TH>Invoice</TH><TH>Patient</TH><TH>Package</TH><TH>Sessions</TH><TH numeric>Price</TH><TH numeric>Paid</TH><TH numeric>Balance</TH><TH className="text-right">Part payment</TH></tr></THead>
              <TBody>
                {pkgs.map((k) => {
                  const p = patientById(s, k.patientId)!;
                  const paid = packagePaid(k);
                  const due = k.price - paid;
                  return (
                    <TR key={k.id}>
                      <TDCode><Link href={`/print/invoice/${k.id}`} className="hover:text-accent">{k.invoiceNo}</Link></TDCode>
                      <TD><Link href={`/patients/${p.id}/sessions`} className="font-medium hover:text-accent">{p.name}</Link><div className="text-[12px] text-ink-3">Sold {fmtDate(k.createdAt)}</div></TD>
                      <TD>{k.name}</TD>
                      <TD className="tnum">{packageSessionsDone(s, k.id)} / {k.totalSessions}</TD>
                      <TD numeric>{inr(k.price)}</TD>
                      <TD numeric>{inr(paid)}</TD>
                      <TD numeric className={due > 0 ? "font-medium text-warn" : "text-ok"}>{inr(due)}</TD>
                      <TD className="text-right">
                        {canPay && due > 0 ? (
                          <form action={recordPayment} className="flex flex-wrap justify-end gap-[6px]">
                            <input type="hidden" name="packageId" value={k.id} />
                            <input type="hidden" name="back" value="/billing" />
                            <Input name="amount" type="number" min={1} max={due} defaultValue={due} required aria-label="Amount" className="h-[30px] w-[100px] text-[12.5px]" />
                            <Select name="mode" defaultValue="UPI" aria-label="Mode" className="h-[30px] w-[86px] text-[12.5px]"><option>UPI</option><option>Cash</option><option>Card</option></Select>
                            <button className="h-[30px] shrink-0 whitespace-nowrap rounded-[10px] px-[12px] text-[12.5px] font-medium bg-surface text-accent shadow-[var(--shadow-raised-sm)] hover:text-accent-hover active:shadow-[var(--shadow-inset-sm)]">Record</button>
                          </form>
                        ) : (
                          <StatusBadge status={due > 0 ? "pending" : "completed"} label={due > 0 ? "Due" : "Paid in full"} />
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Panel>
      )}
    </>
  );
}
