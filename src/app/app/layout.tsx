import Link from "next/link";
import { requirePatient } from "@/lib/auth";
import { readFlash } from "@/lib/flash";
import { AppBrand, AppTabBar } from "@/components/app-tabbar";
import { CallAlert } from "@/components/call/call-alert";
import { Toaster } from "@/components/toaster";
import { initials } from "@/lib/utils";

export const metadata = { title: { default: "My hair care", template: "%s · RF Health" } };

/** The patient app: bottom tabs on phones, a side menu and the full width on computers. */
export default async function PatientAppLayout({ children }: { children: React.ReactNode }) {
  const { patient } = await requirePatient();
  return (
    <div data-soft className="soft-pages min-h-screen bg-[#fff1d0] text-ink lg:pl-[236px]">
      <header className="sticky top-0 z-20 flex h-[64px] items-center justify-between bg-[#164734] px-[16px] lg:hidden">
        <AppBrand />
        <Link href="/app/more" aria-label="My profile" className="grid size-[42px] place-items-center rounded-full bg-white/12 text-[14.5px] font-semibold text-white focus-visible:outline-[#5df2a3]">{initials(patient.name)}</Link>
      </header>
      <main className="px-[16px] pb-[calc(100px+env(safe-area-inset-bottom))] pt-[20px] lg:px-[36px] lg:pb-[48px] lg:pt-[32px]">
        <CallAlert side="patient" />
        {children}
      </main>
      <AppTabBar name={patient.name} />
      <Toaster flash={await readFlash()} className="bottom-[calc(80px+env(safe-area-inset-bottom))] sm:bottom-[calc(80px+env(safe-area-inset-bottom))] lg:bottom-[24px]" />
    </div>
  );
}
