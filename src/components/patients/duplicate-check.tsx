"use client";

import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { findSimilar } from "@/app/actions/search";
import type { Similar } from "@/lib/duplicates";

const WHY = { abha: "Same ABHA number", phone: "Same mobile number", name: "Same name and about the same age" };

/** Watches the form it sits in and warns when the person may already have a record. */
export function DuplicateCheck() {
  const root = useRef<HTMLDivElement>(null);
  const [found, setFound] = useState<Similar[]>([]);

  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    let timer: ReturnType<typeof setTimeout>;
    let turn = 0;
    let last = "";
    const look = async () => {
      const fd = new FormData(form);
      const get = (k: string) => String(fd.get(k) ?? "").trim();
      const phone = get("phone").replace(/\D/g, "");
      const who = { name: get("name"), phone: phone.length === 10 ? phone : "", age: Number(get("age")), abha: get("abha") };
      const now = JSON.stringify(who);
      if (now === last) return;
      last = now;
      const mine = ++turn;
      const list = who.phone || who.abha || (who.name.length > 2 && who.age) ? await findSimilar(who).catch(() => []) : [];
      // An older answer must not replace a newer one.
      if (mine === turn) setFound(list);
    };
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(look, 350);
    };
    form.addEventListener("input", later);
    void look();
    return () => {
      turn = -1;
      clearTimeout(timer);
      form.removeEventListener("input", later);
    };
  }, []);

  return (
    <div ref={root} role="status">
      {found.length > 0 && (
        <div className="mt-[18px] rounded-[14px] border border-[#e3b873] bg-[#fdf0d8] p-[16px] text-[15px] text-[#4a2a05]">
          <p className="flex items-center gap-[9px] text-[16px] font-bold"><TriangleAlert className="size-[20px] shrink-0" aria-hidden /> This person may already be a patient</p>
          <ul className="mt-[10px] grid gap-[8px]">
            {found.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-[14px] gap-y-[4px] rounded-[11px] bg-[#fff] px-[14px] py-[10px]">
                <span className="min-w-0"><b className="font-semibold text-[#0c291d]">{p.name}</b>, {p.age} years, {p.uhid}<span className="block text-[14px]">{WHY[p.why]}</span></span>
                <a href={`/patients/${p.id}`} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">Open the record<span className="sr-only"> of {p.name} in a new tab</span></a>
              </li>
            ))}
          </ul>
          {found[0].why === "abha" ? (
            <p className="mt-[12px] font-semibold">An ABHA number belongs to one person only. Use the record above, or correct the number.</p>
          ) : (
            <label className="mt-[12px] flex cursor-pointer items-start gap-[10px]">
              <input key={found.map((p) => p.id).join()} type="checkbox" name="notDuplicate" required className="mt-[2px] size-[18px] shrink-0 accent-[#164734]" />
              <span className="font-semibold">I checked. This is a different person, for example someone in the same family.</span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
