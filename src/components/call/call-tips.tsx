import Link from "next/link";
import { Camera } from "lucide-react";
import { Card, CardTitle } from "@/components/app-ui";
import { softQuiet } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

/** What makes a video call useful for the doctor. */
export function CallTips({ uhid }: { uhid: string }) {
  return (
    <Card>
      <CardTitle>For a good call</CardTitle>
      <ul className="list-disc space-y-[7px] pl-[18px] text-[15px] leading-[1.5] text-ink-2">
        <li>Sit facing a window, with dry hair and no oil.</li>
        <li>To show your scalp, use the other camera of your phone. The button is under the picture.</li>
        <li>Have your medicines near you.</li>
        <li>Your patient number is {uhid}. The doctor may ask for it.</li>
      </ul>
      <p className="mt-[14px] text-[15px] leading-[1.5]">Video is less sharp than a photo. Send photos first, so your doctor can look closely.</p>
      <Link href="/app/ask" className={cn(softQuiet, "mt-[12px]")}><Camera size={19} aria-hidden /> Send photos</Link>
    </Card>
  );
}
