import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { isOverdue, needsRebooking, patientById } from "@/lib/hair";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ReviewActions } from "@/components/review-actions";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, daysBetween, fmtDate, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review scheduler" };

const TABS = [
  { key: "upcoming", label: "Next 14 days" },
  { key: "missed", label: "Missed or overdue" },
  { key: "online", label: "Online reviews" },
  { key: "done", label: "Attended" },
] as const;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const user = await requireUser();
  const { tab = "upcoming", error } = await searchParams;
  const s = await db();
  const today = isoDay();
  const end = isoDay(addDays(new Date(), 14));
  const live = s.reviews.filter((r) => {
    const p = patientById(s, r.patientId);
    return p && p.status === "active";
  });
  const sets = {
    upcoming: live.filter((r) => r.status === "scheduled" && r.dueDate >= today && r.dueDate <= end).sort((a, b) => (a.dueDate + (a.slot ?? "")).localeCompare(b.dueDate + (b.slot ?? ""))),
    missed: live.filter(needsRebooking).sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    online: live.filter((r) => r.mode === "online" && r.status === "scheduled").sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    done: s.reviews.filter((r) => r.status === "attended").sort((a, b) => (b.attendedAt ?? "").localeCompare(a.attendedAt ?? "")).slice(0, 40),
  };
  const key = (TABS.some((t) => t.key === tab) ? tab : "upcoming") as keyof typeof sets;
  const rows = sets[key];
  const canAct = CAN.reviews.includes(user.role);

  return (
    <>
      <PageHeader title="Review scheduler" subtitle="Reviews at the doctor's set points, with missed ones flagged until they are rebooked." />
      <ErrorBanner message={error} />
      <div className="mb-[16px] flex flex-wrap gap-[6px]" role="tablist">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/reviews?tab=${t.key}`}
            role="tab"
            aria-selected={key === t.key}
            className={cn("rounded-[8px] border px-[12px] py-[7px] text-[13px]", key === t.key ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink")}
          >
            {t.label} <span className={cn("ml-[4px] tnum", t.key === "missed" && sets.missed.length ? "text-critical" : "text-ink-3")}>{sets[t.key].length}</span>
          </Link>
        ))}
      </div>
      <Panel bodyClassName="p-0">
        {rows.length === 0 ? (
          <EmptyState icon={<CalendarCheck />} title="Nothing here" message={key === "missed" ? "No missed or overdue reviews. Every patient is on schedule." : "No reviews in this list."} />
        ) : (
          <Table>
            <THead>
              <tr><TH>Date</TH><TH>Patient</TH><TH>Review</TH><TH>Mode</TH><TH>Status</TH><TH className="text-right">Action</TH></tr>
            </THead>
            <TBody>
              {rows.map((r) => {
                const p = patientById(s, r.patientId)!;
                return (
                  <TR key={r.id}>
                    <TD className="whitespace-nowrap">
                      {fmtDate(r.dueDate)}{r.slot ? `, ${r.slot}` : ""}
                      {key === "missed" && <div className="text-[12px] text-critical">{daysBetween(r.dueDate, new Date())} days ago</div>}
                    </TD>
                    <TD>
                      <Link href={`/patients/${p.id}/reviews`} className="font-medium hover:text-accent">{p.name}</Link>
                      <div className="text-[12px] text-ink-3">{p.phone}</div>
                    </TD>
                    <TD>
                      {r.label}
                      {r.outcome && key === "done" && <div className="max-w-[320px] whitespace-normal text-[12px] text-ink-3">{r.outcome}</div>}
                    </TD>
                    <TD><Badge tone={r.mode === "online" ? "info" : "neutral"}>{r.mode === "online" ? "Online" : "In clinic"}</Badge></TD>
                    <TD>{isOverdue(r) ? <Badge tone="critical" dot>Overdue</Badge> : <StatusBadge status={r.status} />}</TD>
                    <TD className="text-right">{canAct ? <ReviewActions review={r} back={`/reviews?tab=${key}`} role={user.role} /> : null}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
