"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { softPrimary } from "@/components/ui/soft";

/** The one-time QR code, in front of everything so the patient can scan it. */
export function QrDialog({ back, name, children }: { back: string; name: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={`App code for ${name}`}
      onClose={() => router.replace(back, { scroll: false })}
      className="m-auto w-[min(420px,calc(100vw-28px))] rounded-[20px] bg-[#fff] p-[24px] text-center text-[#0c291d] shadow-2xl backdrop:bg-[#061811]/55"
    >
      <h2 className="text-[22px] font-bold tracking-[-0.03em]">Scan to open the app</h2>
      {children}
      <button type="button" onClick={() => ref.current?.close()} className={`${softPrimary} mt-[18px] w-full`}>Done</button>
    </dialog>
  );
}
