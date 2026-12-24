import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { patientById } from "@/lib/hair";
import { StatusBadge } from "@/components/ui/badge";
import { Card, DateRow, SoftEmpty, SoftPage, SoftTabs } from "@/components/ui/soft";
import { SessionActions } from "@/components/session-actions";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, fmtTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sessions" };

const TABS = [
  { key: "today", label: "Today", empty: "No sessions today" },
  { key: "week", label: "Next 7 days", empty: "No sessions in the next 7 days" },
  { key: "pending", label: "Not logged", empty: "Every past session is logged" },
  { key: "done", label: "Done", empty: "No sessions done yet" },
] as const;

export default async function SessionsPage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const user = await requireUser();
  const { tab = "today", error } = await searchParams;
  const s = await db();
  const today = isoDay();
  const end = isoDay(addDays(new Date(), 7));
  const live = s.treatmentSessions.filter((x) => patientById(s, x.patientId)?.status === "active");
  const day = (x: { scheduledAt: string }) => isoDay(new Date(x.scheduledAt));
  const byTime = (a: { scheduledAt: string }, b: { scheduledAt: string }) => a.scheduledAt.localeCompare(b.scheduledAt);
  const sets = {
    today: live.filter((x) => (x.status === "scheduled" || x.status === "done") && day(x) === today).sort(byTime),
    week: live.filter((x) => x.status === "scheduled" && day(x) > today && day(x) <= end).sort(byTime),
    pending: live.filter((x) => (x.status === "scheduled" && day(x) < today) || x.status === "missed").sort(byTime),
    done: s.treatmentSessions.filter((x) => x.status === "done").sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")).slice(0, 40),
  };
  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const rows = sets[current.key];
  const canAct = CAN.sessions.includes(user.role);

  return (
    <SoftPage title="Sessions" text="PRP, GFC, microneedling and laser sessions from every package.">
      <ErrorBanner message={error} />
      <SoftTabs label="Sessions" current={current.key} items={TABS.map((t) => ({ key: t.key, label: t.label, href: `/sessions?tab=${t.key}`, count: sets[t.key].length }))} />
      <Card delay={60} className={rows.length ? undefined : "pt-[14px]"}>
        {rows.length === 0 ? (
          <SoftEmpty title={current.empty}>Sessions are booked when you sell a package on a patient&rsquo;s Sessions tab.</SoftEmpty>
        ) : (
          <ul>
            {rows.map((x) => {
              const p = patientById(s, x.patientId)!;
              const k = s.packages.find((pk) => pk.id === x.packageId)!;
              const at = x.doneAt ?? x.scheduledAt;
              return (
                <DateRow
                  key={x.id}
                  date={isoDay(new Date(at))}
                  time={fmtTime(at)}
                  title={<Link href={`/patients/${p.id}/sessions`} className="hover:text-accent">{p.name}</Link>}
                  badges={x.status !== "scheduled" && <StatusBadge status={x.status} />}
                  detail={<>{k.sessionType}, session {x.number} of {k.totalSessions}{x.notes && current.key === "done" && <span className="block text-[#0d2421]">{x.notes}</span>}</>}
                >
                  {canAct && p.status === "active" && <SessionActions session={x} back={`/sessions?tab=${current.key}`} consentLabel={`Signed ${k.sessionType} consent form is on file`} />}
                </DateRow>
              );
            })}
          </ul>
        )}
      </Card>
    </SoftPage>
  );
}
