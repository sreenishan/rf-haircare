"use client";

import { useState } from "react";
import { Banknote, CreditCard, Smartphone } from "lucide-react";
import { recordPayment, updateOrder } from "@/app/actions/billing";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { softPrimary } from "@/components/ui/soft";
import { cn, inr } from "@/lib/utils";

const MODES = [["UPI", Smartphone], ["Cash", Banknote], ["Card", CreditCard]] as const;

function PaidBy({ mode, onPick }: { mode: string; onPick: (m: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-[6px] text-[14.5px] font-semibold">Paid by</legend>
      <div className="grid grid-cols-3 gap-[8px]">
        {MODES.map(([m, Icon]) => (
          <label key={m} className="grid cursor-pointer justify-items-center gap-[5px] rounded-[12px] border border-[#d2c8a8] py-[12px] text-[14.5px] font-semibold has-[:checked]:border-accent has-[:checked]:bg-[#f9ebca] has-[:checked]:text-[#123b2b] has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
            <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => onPick(m)} className="sr-only" />
            <Icon className="size-[23px]" aria-hidden />{m}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Opens the payment panel for one package: how much, how it was paid, what stays open. */
export function TakePayment({ packageId, patient, name, due, payments, className }: { packageId: number; patient: string; name: string; due: number; payments: { id: number; text: string; amount: number }[]; className?: string }) {
  return (
    <SidePanel title={patient} note={`${name}. ${inr(due)} left to pay.`} button="Take payment" label={`Take payment from ${patient}`} className={cn(softPrimary, className)}>
      <PaymentForm packageId={packageId} due={due} />
      {payments.length > 0 && (
        <>
          <h3 className="mb-[10px] mt-[28px] text-[17px] font-bold">Paid so far</h3>
          <ul className="grid gap-[9px]">
            {payments.map((p) => <li key={p.id} className="flex justify-between gap-[12px]"><span className="text-[#2f5242]">{p.text}</span><b className="tnum">{inr(p.amount)}</b></li>)}
          </ul>
        </>
      )}
    </SidePanel>
  );
}

function PaymentForm({ packageId, due }: { packageId: number; due: number }) {
  const [amount, setAmount] = useState(String(due));
  const [mode, setMode] = useState("UPI");
  const value = Number(amount);
  const ok = value > 0 && value <= due;
  const half = Math.round(due / 2);
  return (
    <SendForm action={recordPayment} hidden={{ packageId }} ready={ok} submit={ok ? `Save ${inr(value)} by ${mode}` : value > due ? `Only ${inr(due)} is due` : "Enter an amount"} buttonClass="h-[52px]">
      <label className="block text-[14.5px] font-semibold">
        <span className="mb-[6px] block">Amount</span>
        <span className="relative block">
          <span aria-hidden className="absolute left-[16px] top-1/2 -translate-y-1/2 text-[25px] text-[#2f5242]">₹</span>
          <input name="amount" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 8))} className="h-[62px] w-full rounded-[11px] border border-[#b3b396] pl-[42px] pr-[13px] text-[28px] font-bold tracking-[-0.03em] outline-none focus:border-accent focus:ring-1 focus:ring-accent" />
        </span>
      </label>
      <div className="-mt-[6px] flex flex-wrap gap-[8px]">
        {([["Full amount", due], ["Half", half]] as const).filter(([, v], i) => i === 0 || (v > 0 && v < due)).map(([label, v]) => (
          <button key={label} type="button" aria-pressed={value === v} onClick={() => setAmount(String(v))} className={cn("h-[38px] rounded-full border px-[14px] text-[14.5px] font-semibold", value === v ? "border-accent bg-accent text-white" : "border-[#d2c8a8] hover:bg-[#f9ebca]")}>{label}, {inr(v)}</button>
        ))}
      </div>
      <PaidBy mode={mode} onPick={setMode} />
      <p className="flex justify-between"><span className="text-[#2f5242]">Left after this</span><b className="text-[16px] tnum" aria-live="polite">{inr(ok ? due - value : due)}</b></p>
    </SendForm>
  );
}

/** The patient is at the desk: hand over the products and note how they paid. */
export function CollectOrder({ orderId, patient, items, total, className }: { orderId: number; patient: string; items: string; total: number; className?: string }) {
  const [mode, setMode] = useState("UPI");
  return (
    <SidePanel title={`${patient} collects`} note={items} button="Collected" label={`Collected by ${patient}`} className={cn(softPrimary, className)}>
      <p className="mb-[18px] text-[34px] font-bold tracking-[-0.04em] tnum">{inr(total)}</p>
      <SendForm action={updateOrder} hidden={{ orderId, status: "collected" }} submit={`Save ${inr(total)} by ${mode}`} buttonClass="h-[52px]">
        <PaidBy mode={mode} onPick={setMode} />
      </SendForm>
    </SidePanel>
  );
}
