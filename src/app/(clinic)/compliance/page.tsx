import Link from "next/link";
import { db } from "@/lib/store";
import { completeErasure, rejectErasure, reportBreach, updateBreach } from "@/app/actions/privacy";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGrid, Input, Textarea } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { cn, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy & compliance" };

const TABS = [
  ["overview", "Overview"],
  ["erasure", "Erasure requests"],
  ["breach", "Breach reports"],
  ["exports", "Export log"],
  ["audit", "Activity log"],
] as const;

const AI = [
  { name: "Photo quality check", does: "Flags blur, poor light and low resolution before a photo is saved", status: "Live", note: "Handles the image, not the diagnosis" },
  { name: "Photo alignment", does: "Matches shift, tilt and zoom to the baseline of the same view", status: "Live", note: "Handles the image, not the diagnosis" },
  { name: "Hair density or coverage score", does: "Would measure change from standard photos or trichoscopy", status: "Held", note: "Likely a medical device: needs a regulatory opinion first" },
  { name: "Grade suggestion", does: "Would propose a Norwood or Ludwig grade for the doctor to confirm", status: "Held", note: "Likely a medical device: needs a regulatory opinion first" },
];

export default async function CompliancePage({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string }> }) {
  const { tab = "overview", error } = await searchParams;
  const s = await db();
  const pendingErasure = s.erasureRequests.filter((r) => r.status === "pending");
  const openBreaches = s.breachReports.filter((b) => b.status === "open");
  const live = s.patients.filter((p) => p.status !== "erased");
  const count = (purpose: string) => live.filter((p) => s.consents.some((c) => c.patientId === p.id && c.purpose === purpose && !c.revokedAt)).length;
  const now = Date.now();

  return (
    <>
      <PageHeader title="Privacy & compliance" subtitle="Built for the DPDP Act from day one: consent per purpose, logged exports, erasure and breach reporting. A product view, not legal advice." />
      <ErrorBanner message={error} />
      <div className="mb-[16px] flex flex-wrap gap-[6px]">
        {TABS.map(([k, l]) => (
          <Link key={k} href={`/compliance?tab=${k}`} className={cn("rounded-[8px] border px-[12px] py-[7px] text-[13px]", tab === k ? "border-transparent bg-surface font-medium text-accent shadow-[var(--shadow-inset-sm)]" : "border-transparent bg-surface text-ink-2 shadow-[var(--shadow-raised-sm)] hover:text-ink")}>
            {l}
            {k === "erasure" && pendingErasure.length > 0 && <span className="ml-[6px] text-warn">{pendingErasure.length}</span>}
            {k === "breach" && openBreaches.length > 0 && <span className="ml-[6px] text-critical">{openBreaches.length}</span>}
          </Link>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-[20px] xl:grid-cols-2">
          <Panel title="Consent on file">
            <dl className="grid grid-cols-3 gap-[12px]">
              {[["Clinical record", count("clinical_record")], ["Teaching", count("teaching")], ["Research", count("research")]].map(([l, n]) => (
                <div key={l as string}>
                  <dt className="microlabel">{l}</dt>
                  <dd className="mt-[4px] text-[22px] font-semibold tnum">{n}<span className="text-[13px] font-normal text-ink-3"> / {live.length}</span></dd>
                </div>
              ))}
            </dl>
            <p className="mt-[12px] text-[12.5px] text-ink-3">Consent is recorded per purpose and can be withdrawn by the clinic or by the patient in the app.</p>
          </Panel>
          <Panel title="How the module meets the rules">
            <ul className="space-y-[8px] text-[13px] text-ink-2">
              <li><span className="font-medium text-ink">DPDP Act 2023 and Rules 2025:</span> notice and consent per purpose, erasure and breach flows live now, ahead of the May 2027 duties.</li>
              <li><span className="font-medium text-ink">NMC advertising guidelines:</span> no share-to-social button; exports off by default, consent-checked and logged.</li>
              <li><span className="font-medium text-ink">Telemedicine Practice Guidelines 2020:</span> online reviews confirm patient identity and consent before starting.</li>
              <li><span className="font-medium text-ink">CDSCO software guidance:</span> AI that measures or grades stays off (below).</li>
              <li><span className="font-medium text-ink">ABDM:</span> ABHA numbers are recorded on enrolment for linking, as in other modules.</li>
            </ul>
          </Panel>
          <Panel title="AI features" bodyClassName="p-0" className="xl:col-span-2">
            <Table>
              <THead><tr><TH>Feature</TH><TH>What it does</TH><TH>Status</TH><TH>Why</TH></tr></THead>
              <TBody>
                {AI.map((a) => (
                  <TR key={a.name}>
                    <TD className="font-medium">{a.name}</TD>
                    <TD className="min-w-[260px] whitespace-normal text-ink-2">{a.does}</TD>
                    <TD><Badge tone={a.status === "Live" ? "ok" : "warn"} dot>{a.status === "Live" ? "Live" : "Held back"}</Badge></TD>
                    <TD className="min-w-[220px] whitespace-normal text-ink-3">{a.note}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <p className="border-t border-line px-[20px] py-[12px] text-[12.5px] text-ink-3">
              Held features are not built into this release and cannot be switched on from the clinic. They follow only after an assessment under CDSCO&rsquo;s medical device software guidance (21 July 2026).
            </p>
          </Panel>
        </div>
      )}

      {tab === "erasure" && (
        <Panel bodyClassName="p-0">
          {s.erasureRequests.length === 0 ? (
            <EmptyState title="No erasure requests" message="Patients ask for erasure from the privacy screen of the app." />
          ) : (
            <ul className="divide-y divide-line">
              {s.erasureRequests.map((r) => (
                <li key={r.id} className="px-[20px] py-[16px]">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="text-[14px] font-semibold">{r.patientName}</span>
                    <StatusBadge status={r.status} />
                    <span className="text-[12.5px] text-ink-3">Requested {fmtDateTime(r.requestedAt)}</span>
                  </div>
                  <p className="mt-[4px] text-[13px] text-ink-2">&ldquo;{r.reason}&rdquo;</p>
                  {r.status !== "pending" ? (
                    <p className="mt-[6px] text-[12.5px] text-ink-3">{r.note} · {r.closedBy}, {fmtDateTime(r.closedAt)}</p>
                  ) : (
                    <div className="mt-[12px] grid gap-[14px] lg:grid-cols-2">
                      <form action={completeErasure} className="space-y-[8px] rounded-[10px] border border-line p-[14px]">
                        <input type="hidden" name="requestId" value={r.id} />
                        <p className="text-[13px] font-medium">Erase</p>
                        <label className="flex items-start gap-[8px] text-[13px]"><input type="radio" name="scope" value="app" defaultChecked className="mt-[3px] accent-[#0f766e]" /> App data and home photos only. The clinical record is kept under medical-record retention rules.</label>
                        <label className="flex items-start gap-[8px] text-[13px]"><input type="radio" name="scope" value="full" className="mt-[3px] accent-[#0f766e]" /> Everything, including clinic photos and notes (only where no retention duty applies). Billing rows are kept, anonymised.</label>
                        <Input name="note" placeholder="Note to the record (optional)" aria-label="Note" />
                        <label className="flex items-center gap-[8px] text-[12.5px] text-critical"><input type="checkbox" name="confirm" required className="accent-[#b42323]" /> This cannot be undone</label>
                        <Button type="submit" variant="danger" size="sm">Complete erasure</Button>
                      </form>
                      <form action={rejectErasure} className="space-y-[8px] rounded-[10px] border border-line p-[14px]">
                        <input type="hidden" name="requestId" value={r.id} />
                        <p className="text-[13px] font-medium">Decline, with a reason</p>
                        <Textarea name="note" required minLength={10} placeholder="For example: treatment records must be kept for three years; app data will be erased instead." aria-label="Reason" />
                        <Button type="submit" variant="secondary" size="sm">Decline request</Button>
                      </form>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {tab === "breach" && (
        <div className="grid gap-[20px] xl:grid-cols-[1fr_380px]">
          <Panel title="Incidents" bodyClassName="p-0">
            {s.breachReports.length === 0 ? (
              <EmptyState title="No incidents logged" message="Log any suspected personal-data breach at once: CERT-In expects some incidents reported within six hours." />
            ) : (
              <ul className="divide-y divide-line">
                {s.breachReports.map((b) => {
                  const hours = (now - new Date(b.detectedAt).getTime()) / 3_600_000;
                  const left = 6 - hours;
                  return (
                    <li key={b.id} className="px-[20px] py-[16px]">
                      <div className="flex flex-wrap items-center gap-[8px]">
                        <span className="text-[14px] font-semibold">{b.title}</span>
                        <StatusBadge status={b.status} />
                        {b.status === "open" && !b.certInReportedAt && (
                          <Badge tone={left > 0 ? "warn" : "critical"}>{left > 0 ? `CERT-In due in ${Math.floor(left)} h ${Math.round((left % 1) * 60)} m` : "CERT-In window passed"}</Badge>
                        )}
                      </div>
                      <p className="mt-[4px] text-[12.5px] text-ink-3">Detected {fmtDateTime(b.detectedAt)} · {b.affectedPatients} patients affected · logged by {b.reportedBy}</p>
                      {b.description && <p className="mt-[6px] text-[13px] text-ink-2">{b.description}</p>}
                      <ol className="mt-[10px] grid gap-[6px] sm:grid-cols-3">
                        {([["certIn", "Reported to CERT-In", b.certInReportedAt], ["board", "Data Protection Board informed", b.boardNotifiedAt], ["patients", "Affected patients told", b.patientsNotifiedAt]] as const).map(([step, label, at]) => (
                          <li key={step} className={cn("rounded-[8px] border px-[10px] py-[8px] text-[12.5px]", at ? "border-ok-border bg-ok-soft" : "border-line")}>
                            <p className="font-medium">{label}</p>
                            {at ? <p className="text-ink-3">{fmtDateTime(at)}</p> : b.status === "open" ? (
                              <form action={updateBreach}><input type="hidden" name="breachId" value={b.id} /><input type="hidden" name="step" value={step} /><button className="text-accent hover:underline">Mark done now</button></form>
                            ) : <p className="text-ink-3">Not recorded</p>}
                          </li>
                        ))}
                      </ol>
                      {b.status === "open" && (
                        <form action={updateBreach} className="mt-[10px]"><input type="hidden" name="breachId" value={b.id} /><input type="hidden" name="step" value="close" /><Button type="submit" variant="secondary" size="sm">Close incident</Button></form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
          <Panel title="Log an incident">
            <form action={reportBreach}>
              <FieldGrid>
                <Field label="What happened" required span={12}><Input name="title" required minLength={5} placeholder="For example: clinic tablet lost" /></Field>
                <Field label="Detected at" required span={12}><Input type="datetime-local" name="detectedAt" required /></Field>
                <Field label="Patients affected" required span={12}><Input type="number" name="affected" min={0} defaultValue={0} required /></Field>
                <Field label="Details" span={12}><Textarea name="description" maxLength={2000} /></Field>
              </FieldGrid>
              <Button type="submit" variant="danger" className="mt-[14px] w-full">Log incident</Button>
            </form>
          </Panel>
        </div>
      )}

      {tab === "exports" && (
        <Panel bodyClassName="p-0">
          {s.exportLog.length === 0 ? <EmptyState title="No exports" message="Every report that leaves the record is logged here." /> : (
            <Table>
              <THead><tr><TH>When</TH><TH>Patient</TH><TH>What</TH><TH>Purpose</TH><TH>By</TH></tr></THead>
              <TBody>
                {s.exportLog.map((e) => {
                  const p = s.patients.find((x) => x.id === e.patientId);
                  return (
                    <TR key={e.id}>
                      <TD className="whitespace-nowrap">{fmtDateTime(e.at)}</TD>
                      <TD>{p && p.status !== "erased" ? <Link href={`/patients/${p.id}/consents`} className="hover:text-accent">{p.name}</Link> : "Erased patient"}</TD>
                      <TD>{e.what}</TD>
                      <TD>{e.purpose}</TD>
                      <TD className="text-ink-2">{e.by}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Panel>
      )}

      {tab === "audit" && (
        <Panel bodyClassName="p-0">
          <Table density="compact">
            <THead><tr><TH>When</TH><TH>Who</TH><TH>Action</TH><TH>Patient</TH><TH>Detail</TH></tr></THead>
            <TBody>
              {s.audit.slice(0, 200).map((a) => {
                const p = a.patientId ? s.patients.find((x) => x.id === a.patientId) : undefined;
                return (
                  <TR key={a.id}>
                    <TD className="whitespace-nowrap">{fmtDateTime(a.at)}</TD>
                    <TD>{a.by}</TD>
                    <TD>{a.action}</TD>
                    <TD>{p ? p.name : "–"}</TD>
                    <TD className="max-w-[360px] whitespace-normal text-ink-2">{a.detail}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </Panel>
      )}

      {tab === "overview" && (pendingErasure.length > 0 || openBreaches.length > 0) && (
        <Notice tone="warn" className="mt-[20px]">
          {pendingErasure.length > 0 && <>{pendingErasure.length} erasure request(s) waiting. </>}
          {openBreaches.length > 0 && <>{openBreaches.length} open incident(s).</>}
        </Notice>
      )}
    </>
  );
}
