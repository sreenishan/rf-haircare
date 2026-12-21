import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { PrintButton } from "@/components/print-button";

/** A4 print documents: letterhead, content, footer. Clinic roles only. */
export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role === "patient") redirect("/app");
  return (
    <div className="min-h-screen bg-surface-2 py-[24px] print:bg-white print:py-0">
      <div className="no-print mx-auto mb-[16px] flex max-w-[210mm] items-center justify-between px-[16px]">
        <PrintButton />
      </div>
      <div className="overflow-x-auto px-[8px]">{children}</div>
    </div>
  );
}
