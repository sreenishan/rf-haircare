"use client";

import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto mt-[40px] max-w-[460px] rounded-[12px] border border-critical-border bg-white px-[28px] py-[28px] text-center">
      <h1 className="text-[16px] font-semibold text-ink">Something went wrong on this screen</h1>
      <p className="mt-[6px] text-[13px] text-ink-3">Nothing was saved from the failed step. Try again.</p>
      <Button className="mt-[16px]" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
