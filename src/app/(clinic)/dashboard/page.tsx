import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/pg";
import { baselineStatus, dashboardMetrics, isOverdue, patientById } from "@/lib/hair";
import { VIEW_LABEL } from "@/lib/constants";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { Badge, Meter, StatusBadge, toneFor } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { addDays, daysBetween, fmtDate, fmtDay, fmtTime, inr, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const s = await db();
  const m = dashboardMetrics(s);
  const today = new Date();
  const weekEnd = isoDay(addDays(today, 7));
  const mine = user.role === "doctor";

  const upcoming = s.reviews
    .filter((r) => r.status === "scheduled" && !isOverdue(r) && r.dueDate <= weekEnd)
    .filter((r) => !mine || patientById(s, r.patientId)?.doctorId === user.id)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const attention = m.missed
    .filter((r) => patientById(s, r.patientId)?.status === "active")
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const incomplete = s.patients
    .filter((p) => p.status === "active")
    .map((p) => ({ p, b: baselineStatus(s, p) }))
    .filter((x) => !x.b.complete);
  const firstVisits = s.appointments
    .filter((a) => (a.status === "booked" || a.status === "arrived") && isoDay(new Date(a.scheduledAt)) === isoDay(today))
    .filter((a) => !mine || !a.doctorId || a.doctorId === user.id)
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const todaySessions = s.treatmentSessions
    .filter((x) => x.status === "scheduled" && isoDay(new Date(x.scheduledAt)) === isoDay(today))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const pendingReferrals = s.skinReferrals.filter((r) => r.status === "pending").length;
  const accessRequests =
    user.role === "owner"
      ? (await q<{ n: number }>("SELECT count(*)::int AS n FROM access_requests WHERE status = 'pending'"))[0].n
      : 0;

  const targets = [
    { label: "Full baseline photo set", value: m.baseline.pct, target: 90, detail: `${m.baseline.n} of ${m.baseline.d} hair patients` },
    { label: "Patients who activated the app", value: m.app.pct, target: 60, detail: `${m.app.n} of ${m.app.d} hair patients` },
    { label: "Logging doses 5+ days a week, month one", value: m.logging.pct, target: 50, detail: `${m.logging.n} of ${m.logging.d} app users` },
    { label: "Six-week reviews attended on time", value: m.sixWeek.pct, target: 70, detail: `${m.sixWeek.n} of ${m.sixWeek.d} due so far` },
  ];

  return (
    <>
      <PageHeader
        title="Hair & Scalp dashboard"
        subtitle={`${fmtDate(today)} · ${m.active} active hair patients · ${pendingReferrals} Skin referrals waiting`}
      />

      {accessRequests > 0 && (
        <Link
          href="/users"
          className="mb-[16px] flex items-center justify-between gap-[12px] rounded-[12px] border border-info-border bg-info-soft px-[16px] py-[12px] text-[13.5px] text-ink hover:border-info"
        >
          <span>
            <span className="font-semibold">{accessRequests} access request{accessRequests === 1 ? "" : "s"}</span> waiting for your approval
          </span>
          <span className="inline-flex items-center gap-[4px] font-medium text-info">Review <ArrowRight className="size-[14px]" aria-hidden /></span>
        </Link>
      )}

      <section aria-label="Pilot targets" className="mb-[20px] grid gap-[12px] sm:grid-cols-2 xl:grid-cols-4">
        {targets.map((t) => (
          <div key={t.label} className="rounded-[12px] border border-line bg-white px-[18px] py-[16px] shadow-[var(--shadow-card)]">
            <div className="flex items-start justify-between gap-[8px]">
              <p className="text-[12.5px] leading-[17px] text-ink-2">{t.label}</p>
              <Badge tone={toneFor(t.value, t.target)}>Target {t.target}%</Badge>
            </div>
            <p className="mt-[10px] text-[28px] font-semibold leading-none tracking-[-0.02em] text-ink tnum">{t.value}%</p>
            <p className="mt-[6px] text-[12px] text-ink-3">{t.detail}</p>
            <div className="mt-[10px] h-[4px] overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent" style={{ width: `${t.value}%` }} />
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-12 gap-[20px]">
        <div className="col-span-12 space-y-[20px] xl:col-span-8">
          <Panel
            title="Needs attention: missed or overdue reviews"
            actions={<Link href="/reviews?tab=missed" className="text-[13px] font-medium text-accent hover:underline">Open scheduler</Link>}
            bodyClassName="p-0"
          >
            {attention.length === 0 ? (
              <EmptyState title="No missed reviews" message="Every review that has fallen due was attended." />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Patient</TH>
                    <TH>Review</TH>
                    <TH>Was due</TH>
                    <TH>Status</TH>
                    <TH className="text-right">Action</TH>
                  </tr>
                </THead>
                <TBody>
                  {attention.map((r) => {
                    const p = patientById(s, r.patientId)!;
                    return (
                      <TR key={r.id}>
                        <TD>
                          <Link href={`/patients/${p.id}`} className="font-medium text-ink hover:text-accent">{p.name}</Link>
                          <div className="text-[12px] text-ink-3">{p.phone}</div>
                        </TD>
                        <TD>{r.label}</TD>
                        <TD>
                          {fmtDate(r.dueDate)}
                          <div className="text-[12px] text-critical">{daysBetween(r.dueDate, today)} days ago</div>
                        </TD>
                        <TD>{r.status === "missed" ? <StatusBadge status="missed" /> : <Badge tone="critical" dot>Overdue</Badge>}</TD>
                        <TD className="text-right">
                          <Link href={`/patients/${p.id}/reviews`} className="text-[13px] font-medium text-accent hover:underline">Rebook</Link>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Panel>

          <Panel title="Reviews in the next 7 days" bodyClassName="p-0">
            {upcoming.length === 0 ? (
              <EmptyState title="No reviews this week" message="Reviews are booked automatically at the doctor's set points when a patient is enrolled." />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Date</TH>
                    <TH>Patient</TH>
                    <TH>Review</TH>
                    <TH>Mode</TH>
                  </tr>
                </THead>
                <TBody>
                  {upcoming.map((r) => {
                    const p = patientById(s, r.patientId)!;
                    return (
                      <TR key={r.id}>
                        <TD className="whitespace-nowrap">{fmtDay(r.dueDate)}{r.slot ? `, ${r.slot}` : ""}</TD>
                        <TD><Link href={`/patients/${p.id}`} className="font-medium hover:text-accent">{p.name}</Link></TD>
                        <TD>{r.label}</TD>
                        <TD><Badge tone={r.mode === "online" ? "info" : "neutral"}>{r.mode === "online" ? "Online" : "In clinic"}</Badge></TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Panel>

          <Panel title="Baseline photo sets still incomplete" bodyClassName="p-0">
            {incomplete.length === 0 ? (
              <EmptyState title="Every active patient has a full baseline set" message="New patients appear here until all their standard views are taken." />
            ) : (
              <ul className="divide-y divide-line">
                {incomplete.map(({ p, b }) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-[12px] px-[20px] py-[12px]">
                    <div className="min-w-0 flex-1">
                      <Link href={`/patients/${p.id}`} className="font-medium text-ink hover:text-accent">{p.name}</Link>
                      <p className="text-[12.5px] text-ink-3">Missing: {b.missing.map((v) => VIEW_LABEL[v]).join(", ")}</p>
                    </div>
                    <Link href={`/patients/${p.id}/photos/capture?view=${b.missing[0]}`} className="inline-flex h-[30px] items-center gap-[6px] rounded-[10px] px-[12px] text-[12.5px] font-medium bg-surface text-accent shadow-[var(--shadow-raised-sm)] hover:text-accent-hover active:shadow-[var(--shadow-inset-sm)]">
                      Take photos <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="col-span-12 space-y-[20px] xl:col-span-4">
          <Panel title="Hair service revenue">
            <dl className="space-y-[12px]">
              <Row label="Revenue per hair patient" value={inr(m.revenue.perPatient)} strong />
              <Row label="Package payments received" value={inr(m.revenue.packages)} />
              <Row label="Product sales collected" value={inr(m.revenue.products)} />
              <Row label="Outstanding on packages" value={inr(m.revenue.outstanding)} />
            </dl>
            <div className="mt-[16px] border-t border-line pt-[14px]">
              <p className="mb-[6px] text-[12.5px] text-ink-2">Package sessions completed</p>
              <Meter value={m.packages.pct} label="Package completion" />
              <p className="mt-[4px] text-[12px] text-ink-3">{m.packages.n} of {m.packages.d} sessions sold</p>
            </div>
            <div className="mt-[14px] border-t border-line pt-[14px]">
              <p className="mb-[6px] text-[12.5px] text-ink-2">All reviews attended on time</p>
              <Meter value={m.reviewsOnTime.pct} label="Reviews on time" />
            </div>
          </Panel>

          <Panel title="First visits today" bodyClassName="p-0" actions={<Link href="/appointments" className="text-[13px] font-medium text-accent hover:underline">Appointments</Link>}>
            {firstVisits.length === 0 ? (
              <EmptyState title="No first visits today" message="New patients booked under Appointments appear here on their day." />
            ) : (
              <ul className="divide-y divide-line">
                {firstVisits.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-[12px] px-[20px] py-[12px]">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{a.name}</p>
                      <p className="truncate text-[12.5px] text-ink-3">{a.status === "arrived" ? "Checked in" : "Booked"}{a.concern ? ` · ${a.concern}` : ""}</p>
                    </div>
                    <span className="shrink-0 text-[13px] tnum text-ink-2">{fmtTime(a.scheduledAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Today's sessions" bodyClassName="p-0">
            {todaySessions.length === 0 ? (
              <EmptyState title="No sessions today" message="Sessions booked from packages appear here on their day." />
            ) : (
              <ul className="divide-y divide-line">
                {todaySessions.map((x) => {
                  const p = patientById(s, x.patientId)!;
                  const pkg = s.packages.find((k) => k.id === x.packageId)!;
                  return (
                    <li key={x.id} className="flex items-center justify-between gap-[12px] px-[20px] py-[12px]">
                      <div>
                        <Link href={`/patients/${p.id}/sessions`} className="font-medium hover:text-accent">{p.name}</Link>
                        <p className="text-[12.5px] text-ink-3">{pkg.sessionType} · session {x.number} of {pkg.totalSessions}</p>
                      </div>
                      <span className="text-[13px] tnum text-ink-2">{fmtTime(x.scheduledAt)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Skin module referrals">
            <p className="text-[13px] leading-[20px] text-ink-2">
              Skin patients who answered yes to <span className="font-medium text-ink">&ldquo;Hair or scalp concerns?&rdquo;</span> at intake.
            </p>
            <p className="mt-[12px] text-[28px] font-semibold leading-none tnum">{pendingReferrals}</p>
            <p className="mt-[4px] text-[12px] text-ink-3">waiting to be offered the hair service</p>
            <Link href="/patients/referrals" className="mt-[14px] inline-flex items-center gap-[6px] text-[13px] font-medium text-accent hover:underline">
              Review referrals <ArrowRight size={14} />
            </Link>
          </Panel>
        </div>
      </div>
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-[12px]">
      <dt className="text-[13px] text-ink-2">{label}</dt>
      <dd className={strong ? "text-[18px] font-semibold tnum text-ink" : "text-[13.5px] font-medium tnum text-ink"}>{value}</dd>
    </div>
  );
}
