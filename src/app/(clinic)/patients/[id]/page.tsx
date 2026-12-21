import Link from "next/link";
import QRCode from "qrcode";
import { ArrowRight, Camera, Smartphone } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { phoneOrigin, type PhoneOrigin } from "@/lib/origin";
import { CAN } from "@/lib/access";
import {
  activePlan,
  adherence,
  baselineStatus,
  dosesDue,
  needsRebooking,
  nextReview,
  packagePaid,
  packageSessionsDone,
} from "@/lib/hair";
import { VIEW_LABEL } from "@/lib/constants";
import { issueAppCode, setPatientStatus } from "@/app/actions/patients";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge, Meter, StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Select, Input } from "@/components/ui/field";
import { PhotoFrame } from "@/components/photo-frame";
import { ErrorBanner } from "@/components/form-bits";
import { addDays, cn, daysBetween, fmtDate, fmtDateTime, inr, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PatientOverview({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ activate?: string; error?: string }>;
}) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { activate, error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const base = baselineStatus(s, p);
  const plan = activePlan(s, id);
  const adh14 = adherence(s, id, 14);
  const next = nextReview(s, id);
  const overdue = s.reviews.filter((r) => r.patientId === id && needsRebooking(r));
  const pkgs = s.packages.filter((k) => k.patientId === id && k.status !== "cancelled");
  const releases = s.releases.filter((r) => r.patientId === id);

  // Latest clinic photo of the first standard view vs its baseline.
  const mainView = base.need[1] ?? base.need[0];
  const baseline = base.have.get(mainView);
  const latest = s.photos
    .filter((ph) => ph.patientId === id && ph.view === mainView && ph.id !== baseline?.id)
    .sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];

  // 14-day adherence strip.
  const strip = plan
    ? Array.from({ length: 14 }, (_, i) => {
        const d = addDays(new Date(), -(14 - i));
        const due = dosesDue(plan, d);
        const logged = s.doseLogs.filter((l) => l.patientId === id && l.date === isoDay(d)).length;
        return { d, due: due.length, logged: Math.min(logged, due.length) };
      })
    : [];

  // The QR code must open on the patient's phone, so it never points to "localhost".
  let qr: string | null = null;
  let qrTarget: PhoneOrigin | null = null;
  if (activate && p.appCode) {
    qrTarget = await phoneOrigin();
    qr = await QRCode.toString(`${qrTarget.origin}/activate?code=${p.appCode}`, { type: "svg", margin: 1, color: { dark: "#0f1d2b", light: "#ffffff" } });
  }

  const canEnrol = CAN.enrol.includes(user.role);
  const canClinical = CAN.clinicalWrite.includes(user.role);

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 space-y-[20px] xl:col-span-8">
        <ErrorBanner message={error} />
        {overdue.length > 0 && (
          <div className="flex flex-wrap items-center gap-[12px] rounded-[12px] border border-critical-border bg-critical-soft px-[16px] py-[12px]">
            <p className="flex-1 text-[13.5px] text-ink">
              <span className="font-semibold text-critical">Review missed:</span> {overdue.map((r) => `${r.label} (due ${fmtDate(r.dueDate)})`).join(", ")}
            </p>
            <Link href={`/patients/${id}/reviews`} className={buttonVariants({ size: "sm" })}>Rebook</Link>
          </div>
        )}

        <Panel
          title="Progress at a glance"
          actions={<Link href={`/patients/${id}/photos/compare?view=${mainView}`} className="text-[13px] font-medium text-accent hover:underline">Open photo comparison</Link>}
        >
          {baseline && latest ? (
            <div className="grid gap-[16px] sm:grid-cols-2">
              <div>
                <p className="microlabel mb-[6px]">Baseline</p>
                <PhotoFrame photo={baseline} />
              </div>
              <div>
                <p className="microlabel mb-[6px]">Latest · {daysBetween(baseline.takenAt, latest.takenAt)} days later</p>
                <PhotoFrame photo={latest} />
              </div>
            </div>
          ) : (
            <EmptyState
              icon={<Camera />}
              title={baseline ? "Only the baseline so far" : "No baseline photos yet"}
              message={baseline ? "Comparisons appear once a later clinic or home photo of the same view is taken." : "Take the standard views at the first visit so every review can compare like with like."}
              action={<Link href={`/patients/${id}/photos/capture?view=${base.missing[0] ?? mainView}`} className={buttonVariants()}>Take standard photos</Link>}
            />
          )}
        </Panel>

        <Panel title="Baseline photo set" actions={base.complete ? <Badge tone="ok" dot>Complete</Badge> : <Badge tone="warn" dot>{base.missing.length} missing</Badge>}>
          <ul className="grid grid-cols-2 gap-[8px] sm:grid-cols-3 lg:grid-cols-5">
            {base.need.map((v) => {
              const have = base.have.get(v);
              return (
                <li key={v}>
                  <Link
                    href={have ? `/patients/${id}/photos?view=${v}` : `/patients/${id}/photos/capture?view=${v}`}
                    className={cn(
                      "flex h-full flex-col rounded-[10px] border px-[12px] py-[10px] text-[13px]",
                      have ? "border-ok-border bg-ok-soft/50 hover:bg-ok-soft" : "border-dashed border-warn-border bg-warn-soft/40 hover:bg-warn-soft"
                    )}
                  >
                    <span className="font-medium text-ink">{VIEW_LABEL[v]}</span>
                    <span className={have ? "text-[12px] text-ok" : "text-[12px] text-warn"}>{have ? fmtDate(have.takenAt) : "Take now"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Treatment adherence" actions={plan && <span className="text-[12.5px] text-ink-3">{plan.regimenName}</span>}>
          {!plan ? (
            <EmptyState title="No active plan" message="The doctor sets the regimen on the Plan & labs tab; the app then reminds the patient." action={canClinical && <Link href={`/patients/${id}/plan`} className={buttonVariants()}>Write plan</Link>} />
          ) : !p.appActivatedAt ? (
            <p className="text-[13.5px] text-ink-2">The patient has not activated the app, so doses are not being logged. Activate it below.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-x-[32px] gap-y-[12px]">
                <div>
                  <p className="microlabel">Last 14 days</p>
                  <p className="mt-[4px] text-[26px] font-semibold leading-none tnum">{adh14.pct}%</p>
                  <p className="mt-[4px] text-[12px] text-ink-3">{adh14.logged} of {adh14.due} doses logged</p>
                </div>
                <div className="min-w-[240px] flex-1">
                  <div className="flex h-[48px] items-end gap-[3px]" aria-label="Doses logged per day, last 14 days">
                    {strip.map((x) => (
                      <div key={x.d.toISOString()} className="flex h-full flex-1 flex-col justify-end" title={`${fmtDate(x.d)}: ${x.logged} of ${x.due}`}>
                        <div
                          className={cn("rounded-t-[3px]", x.due === 0 ? "bg-surface-2" : x.logged === x.due ? "bg-accent" : x.logged > 0 ? "bg-accent/45" : "bg-critical/35")}
                          style={{ height: `${x.due === 0 ? 8 : Math.max(10, (x.logged / x.due) * 100)}%` }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-[4px] flex justify-between text-[11px] text-ink-3">
                    <span>{fmtDate(strip[0]?.d)}</span>
                    <span>Yesterday</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </Panel>
      </div>

      <div className="col-span-12 space-y-[20px] xl:col-span-4">
        <Panel title="Next review">
          {next ? (
            <>
              <p className="text-[18px] font-semibold text-ink">{fmtDate(next.dueDate)}</p>
              <p className="text-[13px] text-ink-2">{next.label} · {next.mode === "online" ? "Online" : "In clinic"}{next.slot ? `, ${next.slot}` : ""}</p>
              <Link href={`/patients/${id}/reviews`} className="mt-[12px] inline-flex items-center gap-[6px] text-[13px] font-medium text-accent hover:underline">
                All reviews <ArrowRight size={14} />
              </Link>
            </>
          ) : (
            <p className="text-[13px] text-ink-3">No review booked.</p>
          )}
        </Panel>

        <Panel title="Patient app">
          {p.appActivatedAt ? (
            <>
              <div className="flex items-center gap-[8px]">
                <Smartphone size={16} className="text-accent" />
                <span className="text-[13.5px] font-medium text-ink">Active since {fmtDate(p.appActivatedAt)}</span>
              </div>
              <p className="mt-[8px] text-[12.5px] text-ink-3">
                {releases.length} progress {releases.length === 1 ? "view" : "views"} released ·{" "}
                {s.photos.filter((ph) => ph.patientId === id && ph.source === "home").length} home photos received
              </p>
            </>
          ) : qr ? (
            <div className="text-center">
              <div className="mx-auto w-[180px]" dangerouslySetInnerHTML={{ __html: qr }} />
              <p className="mt-[8px] text-[13px] text-ink-2">Ask the patient to scan this with their phone camera.</p>
              <p className="mt-[4px] font-mono text-[12.5px] text-ink-3">Code {p.appCode}</p>
              {qrTarget && (
                <p className={cn("mt-[10px] rounded-[10px] bg-surface px-[10px] py-[8px] text-left text-[12.5px] leading-[18px] shadow-[var(--shadow-inset-sm)]", qrTarget.reachable ? "text-ink-2" : "text-critical")}>
                  Opens <span className="font-mono text-ink">{qrTarget.origin}</span>
                  <br />
                  {qrTarget.note}
                </p>
              )}
            </div>
          ) : (
            <>
              <p className="text-[13px] leading-[20px] text-ink-2">Not activated. Activate at this visit: the app carries reminders, monthly photos and released progress home.</p>
              {canEnrol && (
                <form action={issueAppCode} className="mt-[12px]">
                  <input type="hidden" name="patientId" value={id} />
                  <Button type="submit" variant="outline" className="w-full">Show activation QR code</Button>
                </form>
              )}
            </>
          )}
        </Panel>

        <Panel title="Packages">
          {pkgs.length === 0 ? (
            <p className="text-[13px] text-ink-3">No package sold.</p>
          ) : (
            <ul className="space-y-[14px]">
              {pkgs.map((k) => {
                const done = packageSessionsDone(s, k.id);
                const paid = packagePaid(k);
                return (
                  <li key={k.id}>
                    <div className="flex items-center justify-between gap-[8px]">
                      <span className="text-[13.5px] font-medium">{k.name}</span>
                      <StatusBadge status={k.status} />
                    </div>
                    <Meter value={Math.round((done / k.totalSessions) * 100)} label="Sessions done" />
                    <p className="text-[12px] text-ink-3">{done} of {k.totalSessions} sessions · paid {inr(paid)} of {inr(k.price)}</p>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href={`/patients/${id}/sessions`} className="mt-[12px] inline-flex items-center gap-[6px] text-[13px] font-medium text-accent hover:underline">
            Sessions & packages <ArrowRight size={14} />
          </Link>
        </Panel>

        {canClinical && (
          <Panel title="Care status">
            <form action={setPatientStatus} className="space-y-[10px]">
              <input type="hidden" name="patientId" value={id} />
              <Select name="status" defaultValue={p.status} aria-label="Care status">
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="discontinued">Discontinued</option>
              </Select>
              <Input name="reason" placeholder="Reason for the change" aria-label="Reason" required />
              <Button type="submit" variant="secondary" className="w-full">Update status</Button>
            </form>
            <p className="mt-[10px] text-[12px] text-ink-3">Enrolled {fmtDateTime(p.enrolledAt)}</p>
          </Panel>
        )}
      </div>
    </div>
  );
}
