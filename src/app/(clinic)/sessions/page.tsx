import Link from "next/link";
import { Syringe } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { patientById } from "@/lib/hair";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { SessionActions } from "@/components/session-actions";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, fmtDate, fmtTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions" };

const TABS = [
  { key: "today", label: "Today" },
  { key: "week", label: "Next 7 days" },
  { key: "pending", label: "Past, not logged" },
  { key: "done", label: "Logged" },
] as const;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const user = await requireUser();
  const { tab = "today", error } = await searchParams;
  const s = await db();
  const now = new Date();
  const today = isoDay();
  const end = isoDay(addDays(now, 7));
  const live = s.treatmentSessions.filter((x) => patientById(s, x.patientId)?.status === "active");
  const day = (x: { scheduledAt: string }) => isoDay(new Date(x.scheduledAt));
  const sets = {
    today: live.filter((x) => (x.status === "scheduled" || x.status === "done") && day(x) === today),
    week: live.filter((x) => x.status === "scheduled" && day(x) > today && day(x) <= end),
    pending: live.filter((x) => (x.status === "scheduled" && day(x) < today) || x.status === "missed"),
    done: s.treatmentSessions.filter((x) => x.status === "done").sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")).slice(0, 40),
  };
  const key = (TABS.some((t) => t.key === tab) ? tab : "today") as keyof typeof sets;
  const rows = key === "done" ? sets.done : sets[key].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const canAct = CAN.sessions.includes(user.role);

  return (
    <>
      <PageHeader title="Sessions" subtitle="PRP, GFC, microneedling and laser sessions from every package." />
      <ErrorBanner message={error} />
      <div className="mb-[16px] flex flex-wrap gap-[6px]">
        {TABS.map((t) => (
          <Link key={t.key} href={`/sessions?tab=${t.key}`} className={cn("rounded-[8px] border px-[12px] py-[7px] text-[13px]", key === t.key ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink")}>
            {t.label} <span className={cn("ml-[4px] tnum", t.key === "pending" && sets.pending.length ? "text-critical" : "text-ink-3")}>{sets[t.key].length}</span>
          </Link>
        ))}
      </div>
      <Panel bodyClassName="p-0">
        {rows.length === 0 ? (
          <EmptyState icon={<Syringe />} title="No sessions here" message="Sessions are booked when a package is sold on the patient's Sessions tab." />
        ) : (
          <Table>
            <THead>
              <tr><TH>When</TH><TH>Patient</TH><TH>Session</TH><TH>Status</TH><TH className="text-right">Action</TH></tr>
            </THead>
            <TBody>
              {rows.map((x) => {
                const p = patientById(s, x.patientId)!;
                const k = s.packages.find((pk) => pk.id === x.packageId)!;
                return (
                  <TR key={x.id}>
                    <TD className="whitespace-nowrap">{fmtDate(x.doneAt ?? x.scheduledAt)}<div className="text-[12px] text-ink-3">{fmtTime(x.doneAt ?? x.scheduledAt)}</div></TD>
                    <TD><Link href={`/patients/${p.id}/sessions`} className="font-medium hover:text-accent">{p.name}</Link></TD>
                    <TD>{k.sessionType} · {x.number} of {k.totalSessions}{x.notes && key === "done" && <div className="max-w-[320px] whitespace-normal text-[12px] text-ink-3">{x.notes}</div>}</TD>
                    <TD><StatusBadge status={x.status} /></TD>
                    <TD className="text-right">{canAct && p.status === "active" ? <SessionActions session={x} back={`/sessions?tab=${key}`} consentLabel={`Signed ${k.sessionType} consent form is on file`} /> : null}</TD>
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
