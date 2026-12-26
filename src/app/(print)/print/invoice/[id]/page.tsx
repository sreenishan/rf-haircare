import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { packagePaid } from "@/lib/hair";
import { clinicDetails, clinicOfPatient } from "@/lib/clinics";
import { Letterhead } from "@/components/letterhead";
import { fmtDate, inr } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  await requireUser();
  const s = await db();
  const k = s.packages.find((x) => x.id === id);
  if (!k) notFound();
  const p = s.patients.find((x) => x.id === k.patientId)!;
  const paid = packagePaid(k);
  return (
    <article className="print-sheet text-[12.5px] text-ink">
      <Letterhead clinic={clinicDetails(clinicOfPatient(s, p))} title="Package invoice" />
      <section className="mb-[16px] grid grid-cols-2 gap-[6px]">
        <p><span className="text-ink-3">Invoice: </span><span className="font-mono">{k.invoiceNo}</span></p>
        <p><span className="text-ink-3">Date: </span>{fmtDate(k.createdAt)}</p>
        <p><span className="text-ink-3">Patient: </span><span className="font-semibold">{p.name}</span></p>
        <p><span className="text-ink-3">UHID: </span>{p.uhid}</p>
      </section>
      <table className="w-full border-collapse text-[12.5px]">
        <thead>
          <tr className="border-y border-line bg-surface-3 text-left">
            <th className="px-[8px] py-[6px]">Item</th>
            <th className="px-[8px] py-[6px] text-right">Sessions</th>
            <th className="px-[8px] py-[6px] text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <td className="px-[8px] py-[8px]">{k.name} ({k.sessionType})</td>
            <td className="px-[8px] py-[8px] text-right">{k.totalSessions}</td>
            <td className="px-[8px] py-[8px] text-right tnum">{inr(k.price)}</td>
          </tr>
        </tbody>
      </table>
      <h3 className="mb-[4px] mt-[16px] font-semibold">Payments</h3>
      <table className="w-full border-collapse">
        <tbody>
          {k.payments.map((pay) => (
            <tr key={pay.id} className="border-b border-line">
              <td className="px-[8px] py-[6px]">{fmtDate(pay.paidAt)}</td>
              <td className="px-[8px] py-[6px]">{pay.mode}</td>
              <td className="px-[8px] py-[6px] text-right tnum">{inr(pay.amount)}</td>
            </tr>
          ))}
          {k.payments.length === 0 && (
            <tr><td className="px-[8px] py-[6px] text-ink-3" colSpan={3}>No payments yet</td></tr>
          )}
        </tbody>
      </table>
      <div className="ml-auto mt-[12px] w-[260px] space-y-[4px]">
        <p className="flex justify-between"><span>Total</span><span className="tnum">{inr(k.price)}</span></p>
        <p className="flex justify-between"><span>Paid</span><span className="tnum">{inr(paid)}</span></p>
        <p className="flex justify-between border-t border-line pt-[4px] font-semibold"><span>Balance due</span><span className="tnum">{inr(k.price - paid)}</span></p>
      </div>
      <footer className="mt-[40px] border-t border-line pt-[8px] text-[11px] text-ink-3">Computer-generated invoice from RF Health. Sessions are booked at the clinic and can be rescheduled.</footer>
    </article>
  );
}
