import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-2 p-[16px]">
      <div className="w-full max-w-[420px] rounded-[12px] border border-line bg-white px-[28px] py-[32px] text-center">
        <h1 className="text-[16px] font-semibold text-ink">Page not found</h1>
        <p className="mt-[6px] text-[13px] text-ink-3">The record may have been erased or the link is wrong.</p>
        <Link href="/" className={buttonVariants({ className: "mt-[20px]" })}>Go to my workspace</Link>
      </div>
    </div>
  );
}
