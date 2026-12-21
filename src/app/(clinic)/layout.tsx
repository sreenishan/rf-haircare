import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ShieldX } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { NAV_BY_ROLE, canAccess, landingFor } from "@/lib/access";
import { ROLE_LABEL } from "@/lib/constants";
import { readFlash } from "@/lib/flash";
import { db } from "@/lib/store";
import { ShellFrame } from "@/components/shell-frame";
import { buttonVariants } from "@/components/ui/button";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role === "patient") redirect("/app");
  const pathname = (await headers()).get("x-pathname") ?? "/";
  if (user.mustChangePassword && pathname !== "/account") redirect("/account?first=1");
  const allowed = canAccess(user.role, pathname);
  return (
    <ShellFrame
      nav={NAV_BY_ROLE[user.role]}
      user={{ name: user.name, title: user.title }}
      roleLabel={ROLE_LABEL[user.role]}
      clinicName={(await db()).settings.clinicName}
      flash={await readFlash()}
    >
      {allowed ? (
        children
      ) : (
        <div className="flex min-h-[50vh] items-center justify-center">
          <div className="w-full max-w-[460px] rounded-[12px] border border-line bg-white px-[28px] py-[32px] text-center">
            <div className="mx-auto mb-[16px] flex h-[48px] w-[48px] items-center justify-center rounded-[12px] border border-warn-border bg-warn-soft text-warn">
              <ShieldX size={22} strokeWidth={1.75} />
            </div>
            <h1 className="text-[16px] font-semibold text-ink">No access to this screen</h1>
            <p className="mt-[6px] text-[13px] leading-[20px] text-ink-3">
              The {ROLE_LABEL[user.role]} role cannot open this page.
            </p>
            <Link href={landingFor(user.role)} className={buttonVariants({ className: "mt-[20px]" })}>
              Go to my workspace
            </Link>
          </div>
        </div>
      )}
    </ShellFrame>
  );
}
