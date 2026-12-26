import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { packagePaid, packageSessionsDone } from "@/lib/hair";
import { createPackage, recordPayment } from "@/app/actions/billing";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Meter, StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldGrid, Input, Select } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SessionActions } from "@/components/session-actions";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, fmtDate, fmtDateTime, inr, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PatientSessionsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const pkgs = s.packages.filter((k) => k.patientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const canSell = [...CAN.billing, "doctor"].includes(user.role);
  const canPay = CAN.billing.includes(user.role);
  const canSession = CAN.sessions.includes(user.role);
  const back = `/patients/${id}/sessions`;

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 space-y-[20px] xl:col-span-8">
        <ErrorBanner message={error} />
        {pkgs.length === 0 && (
          <Panel>
            <EmptyState title="No package yet" message="Sell a PRP, GFC, microneedling or laser package; every session is booked at the template's interval." />
          </Panel>
        )}
        {pkgs.map((k) => {
          const paid = packagePaid(k);
          const done = packageSessionsDone(s, k.id);
          const sessions = s.treatmentSessions.filter((x) => x.packageId === k.id).sort((a, b) => a.number - b.number);
          return (
            <Panel
              key={k.id}
              title={
                <div className="flex flex-wrap items-center gap-[8px]">
                  <h2 className="text-[15px] font-semibold">{k.name}</h2>
                  <StatusBadge status={k.status} />
                  <span className="font-mono text-[12px] text-ink-3">{k.invoiceNo}</span>
                </div>
              }
              actions={<Link href={`/print/invoice/${k.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>Invoice</Link>}
              bodyClassName="p-0"
            >
              <div className="grid gap-[16px] border-b border-line px-[20px] py-[14px] sm:grid-cols-3">
                <div>
                  <p className="microlabel">Sessions</p>
                  <Meter value={Math.round((done / k.totalSessions) * 100)} label="Sessions done" />
                  <p className="text-[12px] text-ink-3">{done} of {k.totalSessions} done</p>
                </div>
                <div>
                  <p className="microlabel">Paid</p>
                  <p className="mt-[2px] text-[15px] font-semibold tnum">{inr(paid)} <span className="text-[12.5px] font-normal text-ink-3">of {inr(k.price)}</span></p>
                  <p className="text-[12px] text-ink-3">{k.payments.length} part payment(s)</p>
                </div>
                <div>
                  <p className="microlabel">Balance</p>
                  <p className={k.price - paid > 0 ? "mt-[2px] text-[15px] font-semibold text-warn tnum" : "mt-[2px] text-[15px] font-semibold text-ok tnum"}>{inr(k.price - paid)}</p>
                </div>
              </div>
              <Table density="compact">
                <THead>
                  <tr><TH>#</TH><TH>When</TH><TH>Status</TH><TH>Notes</TH><TH className="text-right">Action</TH></tr>
                </THead>
                <TBody>
                  {sessions.map((x) => (
                    <TR key={x.id}>
                      <TD className="tnum">{x.number}</TD>
                      <TD className="whitespace-nowrap">{fmtDateTime(x.doneAt ?? x.scheduledAt)}</TD>
                      <TD><StatusBadge status={x.status} /></TD>
                      <TD className="min-w-[200px] whitespace-normal text-ink-2">
                        {x.notes || "–"}
                        {x.doneBy && <div className="text-[11.5px] text-ink-3">{x.doneBy} · consent signed</div>}
                      </TD>
                      <TD className="text-right">{canSession && p.status === "active" ? <SessionActions session={x} back={back} consentLabel={`Signed ${k.sessionType} consent form is on file`} /> : null}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              {k.payments.length > 0 && (
                <div className="border-t border-line px-[20px] py-[12px] text-[12.5px] text-ink-2">
                  {k.payments.map((pay) => (
                    <p key={pay.id}>{fmtDate(pay.paidAt)} · {inr(pay.amount)} by {pay.mode} · received by {pay.receivedBy}</p>
                  ))}
                </div>
              )}
              {canPay && k.price - paid > 0 && (
                <form action={recordPayment} className="flex flex-wrap items-end gap-[10px] border-t border-line px-[20px] py-[14px]">
                  <input type="hidden" name="packageId" value={k.id} />
                  <input type="hidden" name="back" value={back} />
                  <div>
                    <label htmlFor={`amt${k.id}`} className="mb-[6px] block text-[12.5px] font-medium text-ink-2">Part payment (₹)</label>
                    <Input id={`amt${k.id}`} name="amount" type="number" min={1} max={k.price - paid} required className="w-[140px]" defaultValue={k.price - paid} />
                  </div>
                  <Select name="mode" aria-label="Payment mode" defaultValue="UPI" className="w-[110px]">
                    <option>UPI</option><option>Cash</option><option>Card</option>
                  </Select>
                  <Button type="submit" variant="secondary">Record payment</Button>
                </form>
              )}
            </Panel>
          );
        })}
      </div>
      <div className="col-span-12 xl:col-span-4">
        {canSell && p.status === "active" && s.templates.packages.length === 0 && (
          <Panel title="Sell a package">
            <p className="text-[13px] leading-[20px] text-ink-2">No session packages are set up yet. A doctor adds them, with prices and intervals, under Clinical Templates.</p>
          </Panel>
        )}
        {canSell && p.status === "active" && s.templates.packages.length > 0 && (
          <Panel title="Sell a package">
            <form action={createPackage}>
              <input type="hidden" name="patientId" value={id} />
              <FieldGrid>
                <Field label="Package" required span={12}>
                  <Select name="template" required defaultValue="">
                    <option value="" disabled>Choose</option>
                    {s.templates.packages.map((t) => (
                      <option key={t.name} value={t.name}>{t.name} · {inr(t.price)} · every {t.intervalDays} days</option>
                    ))}
                  </Select>
                </Field>
                <Field label="First session" required span={7}>
                  <Input type="date" name="firstDate" required min={isoDay()} defaultValue={isoDay(addDays(new Date(), 1))} />
                </Field>
                <Field label="Time" required span={5}>
                  <Input type="time" name="firstTime" required defaultValue="16:00" />
                </Field>
                <Field label="Advance (₹)" span={7}>
                  <Input type="number" name="advance" min={0} defaultValue={0} />
                </Field>
                <Field label="Paid by" span={5}>
                  <Select name="mode" defaultValue="UPI">
                    <option>UPI</option><option>Cash</option><option>Card</option>
                  </Select>
                </Field>
              </FieldGrid>
              <Button type="submit" className="mt-[16px] w-full">Sell and book sessions</Button>
            </form>
          </Panel>
        )}
      </div>
    </div>
  );
}
