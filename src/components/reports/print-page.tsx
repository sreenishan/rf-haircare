"use client";

import { Printer } from "lucide-react";

export function PrintPage({ className }: { className?: string }) {
  return <button type="button" onClick={() => window.print()} className={className}><Printer className="size-[18px]" aria-hidden /> Print</button>;
}
