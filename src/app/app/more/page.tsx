import { BookOpen, CalendarCheck, ClipboardList, LogOut, MessageCircleQuestion, ShieldCheck, ShoppingBag } from "lucide-react";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { q } from "@/lib/pg";
import { nextReview } from "@/lib/hair";
import { signOut } from "@/app/actions/auth";
import { Card, Columns, RowLink, ScreenTitle, Stack } from "@/components/app-ui";
import { fmtDate, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "More" };

export default async function AppMore() {
  const { patient: p, user } = await requirePatient();
  const s = await db();
  const doctor = s.users.find((u) => u.id === p.doctorId);
  const [acct] = await q<{ email: string | null }>("SELECT email FROM users WHERE id = $1", [user.id]);
  const review = nextReview(s, p.id);
  const facts = [
    ["Patient number", p.uhid],
    ["Mobile", p.phone],
    ["Email", acct?.email],
    ["Doctor", doctor?.name],
  ].filter(([, v]) => v);
  return (
    <>
      <ScreenTitle title={p.name} />
      <Columns>
        <Card className="divide-y divide-[#eddfbc] p-0">
          <RowLink href="/app/reviews" title="Reviews" detail={review && review.dueDate >= isoDay() ? review.dueDate === isoDay() ? "Next one is today" : `Next one ${fmtDate(review.dueDate)}` : "Check-ups with your doctor"} icon={<CalendarCheck size={23} aria-hidden />} />
          <RowLink href="/app/ask" title="Ask your doctor" detail="Send photos and a question" icon={<MessageCircleQuestion size={23} aria-hidden />} />
          <RowLink href="/app/shop" title="Sessions and products" detail="Change a session, order products" icon={<ShoppingBag size={23} aria-hidden />} />
          <RowLink href="/app/questionnaire" title="Questions about my hair" detail="Your answers for the doctor" icon={<ClipboardList size={23} aria-hidden />} />
          <RowLink href="/app/expect" title="What to expect" detail="Notes from your doctor" icon={<BookOpen size={23} aria-hidden />} />
          <RowLink href="/app/privacy" title="My privacy" detail="Who can use your photos and data" icon={<ShieldCheck size={23} aria-hidden />} />
        </Card>
        <Stack>
          <Card>
            <dl className="grid gap-[12px]">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[14px] text-ink-3">{k}</dt>
                  <dd className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <form action={signOut}>
            <button type="submit" className="flex h-[50px] w-full items-center justify-center gap-[8px] rounded-[14px] border border-[#d2c8a8] bg-[#fff] text-[15.5px] font-semibold text-accent hover:bg-[#f9ebca]">
              <LogOut size={19} aria-hidden /> Sign out
            </button>
          </form>
        </Stack>
      </Columns>
    </>
  );
}
