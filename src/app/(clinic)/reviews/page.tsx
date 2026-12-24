import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { isOverdue, needsRebooking, patientById } from "@/lib/hair";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Card, DateRow, SoftEmpty, SoftPage, SoftTabs } from "@/components/ui/soft";
import { ReviewActions } from "@/components/review-actions";
import { ErrorBanner } from "@/components/form-bits";
import { hmLabel } from "@/lib/slots";
import { addDays, daysBetween, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review scheduler" };

const TABS = [
  { key: "upcoming", label: "Next 14 days", empty: "No reviews in the next 14 days" },
  { key: "missed", label: "Missed or late", empty: "No missed reviews" },
  { key: "online", label: "Online", empty: "No online reviews booked" },
  { key: "done", label: "Attended", empty: "No reviews attended yet" },
] as const;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const user = await requireUser();
  const { tab = "upcoming", error } = await searchParams;
  const s = await db();
  const today = isoDay();
  const end = isoDay(addDays(new Date(), 14));
  const live = s.reviews.filter((r) => patientById(s, r.patientId)?.status === "active");
  const sets = {
    upcoming: live.filter((r) => r.status === "scheduled" && r.dueDate >= today && r.dueDate <= end).sort((a, b) => (a.dueDate + (a.slot ?? "")).localeCompare(b.dueDate + (b.slot ?? ""))),
    missed: live.filter(needsRebooking).sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    online: live.filter((r) => r.mode === "online" && r.status === "scheduled").sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    done: s.reviews.filter((r) => r.status === "attended").sort((a, b) => (b.attendedAt ?? "").localeCompare(a.attendedAt ?? "")).slice(0, 40),
  };
  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const rows = sets[current.key];
  const canAct = CAN.reviews.includes(user.role);

  return (
    <SoftPage title="Review scheduler" text="Check-ups at the doctor's set times. Missed ones stay here until they are booked again.">
      <ErrorBanner message={error} />
      <SoftTabs label="Reviews" current={current.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/reviews?tab=${t.key}`, count: sets[t.key].length }))} />
      <Card delay={60} className={rows.length ? undefined : "pt-[14px]"}>
        {rows.length === 0 ? (
          <SoftEmpty title={current.empty}>{current.key === "missed" ? "Every patient is on time." : "Reviews are booked when a patient starts treatment."}</SoftEmpty>
        ) : (
          <ul>
            {rows.map((r) => {
              const p = patientById(s, r.patientId)!;
              return (
                <DateRow
                  key={r.id}
                  date={r.dueDate}
                  time={current.key === "missed" ? `${daysBetween(r.dueDate, new Date())} days ago` : r.slot ? hmLabel(r.slot) : undefined}
                  title={<Link href={`/patients/${p.id}/reviews`} className="hover:text-accent">{p.name}</Link>}
                  badges={<><Badge tone={r.mode === "online" ? "info" : "neutral"}>{r.mode === "online" ? "Online" : "In clinic"}</Badge>{isOverdue(r) ? <Badge tone="critical">Late</Badge> : r.status !== "scheduled" && <StatusBadge status={r.status} />}</>}
                  detail={<>{r.label}{p.phone && <>, <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="hover:text-accent">{p.phone}</a></>}{r.outcome && current.key === "done" && <span className="block text-[#0d2421]">{r.outcome}</span>}</>}
                >
                  {canAct && <ReviewActions review={r} back={`/reviews?tab=${current.key}`} role={user.role} />}
                </DateRow>
              );
            })}
          </ul>
        )}
      </Card>
    </SoftPage>
  );
}
