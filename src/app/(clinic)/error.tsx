"use client";

import { SoftPage, softPrimary } from "@/components/ui/soft";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <SoftPage title="Something went wrong here" text="The last step was not saved. Please try it again.">
      <button type="button" onClick={reset} className={softPrimary}>Try again</button>
    </SoftPage>
  );
}
