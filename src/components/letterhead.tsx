import Image from "next/image";

export function Letterhead({ clinic, title }: { clinic: { clinicName: string; clinicAddress: string; clinicPhone: string }; title: string }) {
  return (
    <header className="mb-[18px] flex items-start justify-between gap-[16px] border-b-2 border-accent pb-[12px]">
      <div className="flex items-center gap-[12px]">
        <Image src="/brand/rf-logo.png" alt="" width={40} height={40} />
        <div>
          <div className="text-[16px] font-semibold text-ink">{clinic.clinicName}</div>
          <div className="text-[11.5px] text-ink-2">{clinic.clinicAddress} · {clinic.clinicPhone}</div>
        </div>
      </div>
      <div className="text-right text-[13px] font-semibold uppercase tracking-[0.06em] text-accent">{title}</div>
    </header>
  );
}
