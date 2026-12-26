import { BookOpen, CalendarCheck, ClipboardList, LogOut, Mail, Phone, ShieldCheck, ShoppingBag, User } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { q } from "@/lib/pg";
import { signOut } from "@/app/actions/auth";
import { Card, RowLink, ScreenTitle } from "@/components/app-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "More" };

export default async function AppMore() {
  const { patient: p, user } = await requirePatient();
  const s = await db();
  const doctor = s.users.find((u) => u.id === p.doctorId);
  const [acct] = await q<{ email: string | null; mobile: string | null }>(
    "SELECT email, mobile FROM users WHERE id = $1",
    [user.id]
  );
  return (
    <>
      <ScreenTitle title="My profile" />

      {/* Profile card */}
      <Card className="mb-[12px] space-y-[10px]">
        <div className="flex items-center gap-[12px]">
          <span className="flex size-[48px] shrink-0 items-center justify-center rounded-[14px] bg-surface text-accent shadow-[var(--shadow-inset-sm)]">
            <User size={22} />
          </span>
          <div>
            <p className="text-[16px] font-semibold text-ink">{p.name}</p>
            <p className="text-[12px] text-ink-3">{p.uhid}</p>
          </div>
        </div>
        <div className="space-y-[6px] pt-[2px]">
          {acct?.email && (
            <div className="flex items-center gap-[8px] text-[13.5px] text-ink-2">
              <Mail size={15} className="shrink-0 text-ink-3" />
              {acct.email}
            </div>
          )}
          <div className="flex items-center gap-[8px] text-[13.5px] text-ink-2">
            <Phone size={15} className="shrink-0 text-ink-3" />
            {p.phone}
          </div>
        </div>
        {doctor && (
          <p className="border-t border-line pt-[8px] text-[13px] text-ink-2">
            Your doctor: <span className="font-medium text-ink">{doctor.name}</span>
          </p>
        )}
      </Card>
      <Card className="divide-y divide-line p-0">
        <RowLink href="/app/reviews" title="Reviews" detail="Upcoming reviews, online video reviews" icon={<CalendarCheck size={18} />} />
        <RowLink href="/app/shop" title="Sessions and refills" detail="Book your next session, reorder products" icon={<ShoppingBag size={18} />} />
        <RowLink href="/app/expect" title="What to expect" detail="Notes from your doctor" icon={<BookOpen size={18} />} />
        <RowLink href="/app/questionnaire" title="Hair questionnaire" detail="Update your history for your doctor" icon={<ClipboardList size={18} />} />
        <RowLink href="/app/privacy" title="Privacy and consent" detail="Your choices about your photos and data" icon={<ShieldCheck size={18} />} />
      </Card>
      <form action={signOut} className="mt-[14px]">
        <button type="submit" className="flex h-[44px] w-full items-center justify-center gap-[8px] rounded-[12px] border border-line bg-white text-[14px] text-ink-2 hover:bg-surface-3">
          <LogOut size={16} /> Sign out
        </button>
      </form>
      <p className="mt-[16px] text-center text-[11.5px] text-ink-3">A product of RF Health</p>
    </>
  );
}
