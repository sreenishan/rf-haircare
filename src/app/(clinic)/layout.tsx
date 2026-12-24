import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { NAV_BY_ROLE, canAccess, landingFor } from "@/lib/access";
import { ROLE_LABEL } from "@/lib/constants";
import { missedReviews } from "@/lib/day";
import { followUpCount, followUps } from "@/lib/followups";
import { openQuestions } from "@/lib/questions";
import { CallAlert } from "@/components/call/call-alert";
import { cancelAlerts, visitRequests } from "@/lib/first-visit";
import { readFlash } from "@/lib/flash";
import { q } from "@/lib/pg";
import { db } from "@/lib/store";
import { ShellFrame } from "@/components/shell-frame";
import { SoftPage, softPrimary } from "@/components/ui/soft";

export default async function ClinicLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  if (user.role === "patient") redirect("/app");
  const pathname = (await headers()).get("x-pathname") ?? "/";
  if (user.mustChangePassword && pathname !== "/account") redirect("/account?first=1");
  const allowed = canAccess(user.role, pathname);
  const s = await db();
  const counts: Record<string, number> = {
    "/appointments": visitRequests(s, user).length + cancelAlerts(s, user).length,
    "/questions": user.role === "doctor" ? openQuestions(s, user).length : 0,
    "/followups": followUpCount(followUps(s, user), user.role),
    "/reviews": missedReviews(s, user).length,
    "/patients/referrals": s.skinReferrals.filter((r) => r.status === "pending").length,
  };
  if (user.role === "owner") {
    const [w] = await q<{ demos: number }>("SELECT count(*)::int AS demos FROM demo_requests WHERE contacted_at IS NULL");
    counts["/demo-requests"] = w.demos;
  }
  const nav = NAV_BY_ROLE[user.role].map((n) => ({ ...n, count: counts[n.href] || undefined }));
  return (
    <ShellFrame
      nav={nav}
      user={{ name: user.name, title: user.title }}
      roleLabel={ROLE_LABEL[user.role]}
      clinicName={s.settings.clinicName}
      flash={await readFlash()}
    >
      {user.role === "doctor" && <CallAlert side="doctor" />}
      {allowed ? (
        children
      ) : (
        <SoftPage title="You can't open this page" text={`You are signed in as ${ROLE_LABEL[user.role]}, and this role does not include it.`}>
          <Link href={landingFor(user.role)} className={softPrimary}>Go to my pages</Link>
        </SoftPage>
      )}
    </ShellFrame>
  );
}
