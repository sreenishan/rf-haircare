"use client";

import { useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

const box = "h-[46px] rounded-[12px] border border-[#a9bdb7] bg-[#fff] text-[15px] text-[#0d2421]";

/** Search and choices for the patient list. Results follow as you type. */
export function PatientSearch({ q, status, doctor, need, doctors }: { q: string; status: string; doctor: string; need: string; doctors: { id: number; name: string }[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = () => {
    clearTimeout(timer.current);
    if (!form.current) return;
    const u = new URLSearchParams();
    new FormData(form.current).forEach((v, k) => {
      const text = String(v).trim();
      if (text && !(k === "status" && text === "active")) u.set(k, text);
    });
    start(() => router.replace(u.size ? `/patients?${u}` : "/patients", { scroll: false }));
  };

  return (
    <form
      ref={form}
      role="search"
      aria-busy={busy}
      className="flex flex-wrap gap-[10px]"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <input type="hidden" name="need" value={need} />
      <div className="relative min-w-0 flex-[1_1_260px]">
        <Search className="pointer-events-none absolute left-[14px] top-[14px] size-[18px] text-[#48605b]" aria-hidden />
        <input
          name="q"
          type="search"
          defaultValue={q}
          placeholder="Search by name, mobile or patient number"
          aria-label="Search patients"
          autoComplete="off"
          onChange={() => {
            clearTimeout(timer.current);
            timer.current = setTimeout(go, 300);
          }}
          className={`${box} w-full pl-[42px] pr-[12px] placeholder:text-[#5f746f]`}
        />
      </div>
      <select name="status" defaultValue={status} onChange={go} aria-label="Treatment" className={`${box} min-w-0 flex-[1_1_150px] px-[12px] sm:flex-none`}>
        <option value="active">In treatment</option>
        <option value="completed">Completed</option>
        <option value="discontinued">Stopped</option>
        <option value="all">Everyone</option>
      </select>
      {doctors.length > 1 && (
        <select name="doctor" defaultValue={doctor} onChange={go} aria-label="Doctor" className={`${box} min-w-0 flex-[1_1_150px] px-[12px] sm:flex-none`}>
          <option value="">All doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      )}
    </form>
  );
}
