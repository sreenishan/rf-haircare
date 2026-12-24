"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { softPrimary } from "@/components/ui/soft";

export function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setDone(true);
      setTimeout(() => setDone(false), 2000);
    } catch {
      // The browser blocked it; the code is on the page to copy by hand.
    }
  };
  return (
    <button type="button" onClick={copy} className={softPrimary}>
      {done ? <Check className="size-[18px]" aria-hidden /> : <Copy className="size-[18px]" aria-hidden />}
      <span aria-live="polite">{done ? "Copied" : "Copy code"}</span>
    </button>
  );
}
