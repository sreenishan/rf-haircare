import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { CONSENT_HELP, CONSENT_LABEL } from "@/lib/constants";
import { grantConsent, revokeConsent } from "@/app/actions/privacy";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { fmtDateTime } from "@/lib/utils";
import type { ConsentPurpose } from "@/lib/types";

export const dynamic = "force-dynamic";

const PURPOSES: ConsentPurpose[] = ["clinical_record", "teaching", "research"];

export default async function ConsentsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { error } = await searchParams;
  const s = await db();
  const consents = s.consents.filter((c) => c.patientId === id).sort((a, b) => b.grantedAt.localeCompare(a.grantedAt));
  const exports = s.exportLog.filter((e) => e.patientId === id);
  const erasure = s.erasureRequests.filter((e) => e.patientId === id);
  const canEdit = CAN.consents.includes(user.role);

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 space-y-[20px] xl:col-span-8">
        <ErrorBanner message={error} />
        <Panel title="Consent per purpose" bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {PURPOSES.map((purpose) => {
              const active = consents.find((c) => c.purpose === purpose && !c.revokedAt);
              return (
                <li key={purpose} className="flex flex-wrap items-start gap-[14px] px-[20px] py-[16px]">
                  <div className="min-w-[240px] flex-1">
                    <div className="flex items-center gap-[8px]">
                      <span className="text-[14px] font-semibold">{CONSENT_LABEL[purpose]}</span>
                      {active ? <Badge tone="ok" dot>Given</Badge> : <Badge tone="neutral" dot>Not given</Badge>}
                    </div>
                    <p className="mt-[4px] text-[12.5px] leading-[18px] text-ink-3">{CONSENT_HELP[purpose]}</p>
                    {active && (
                      <p className="mt-[4px] text-[12px] text-ink-3">
                        {fmtDateTime(active.grantedAt)} · {active.method === "patient_app" ? "given in the patient app" : `signed form, recorded by ${active.recordedBy}`}
                      </p>
                    )}
                  </div>
                  {canEdit &&
                    (active ? (
                      <form action={revokeConsent}>
                        <input type="hidden" name="patientId" value={id} />
                        <input type="hidden" name="consentId" value={active.id} />
                        <Button type="submit" variant="secondary" size="sm">Withdraw</Button>
                      </form>
                    ) : (
                      <form action={grantConsent} className="flex items-center gap-[10px]">
                        <input type="hidden" name="patientId" value={id} />
                        <input type="hidden" name="purpose" value={purpose} />
                        <label className="flex items-center gap-[6px] text-[12.5px] text-ink-2">
                          <input type="checkbox" name="signed" required className="accent-[#0f766e]" /> Signed form on file
                        </label>
                        <Button type="submit" size="sm">Record</Button>
                      </form>
                    ))}
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel title="Consent history" bodyClassName="p-0">
          <Table density="compact">
            <THead><tr><TH>Purpose</TH><TH>Given</TH><TH>Withdrawn</TH><TH>How</TH></tr></THead>
            <TBody>
              {consents.map((c) => (
                <TR key={c.id}>
                  <TD>{CONSENT_LABEL[c.purpose]}</TD>
                  <TD>{fmtDateTime(c.grantedAt)}</TD>
                  <TD>{c.revokedAt ? fmtDateTime(c.revokedAt) : "–"}</TD>
                  <TD className="text-ink-2">{c.method === "patient_app" ? "Patient app" : `Signed form · ${c.recordedBy}`}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Panel>
      </div>
      <div className="col-span-12 space-y-[20px] xl:col-span-4">
        <Panel title="Exports of this record" bodyClassName="p-0">
          {exports.length === 0 ? (
            <EmptyState title="Never exported" message="Exports are off by default and every one is logged here." />
          ) : (
            <ul className="divide-y divide-line">
              {exports.map((e) => (
                <li key={e.id} className="px-[20px] py-[10px] text-[13px]">
                  <div className="font-medium">{e.what}</div>
                  <div className="text-[12px] text-ink-3">{e.purpose} · {e.by} · {fmtDateTime(e.at)}</div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {erasure.length > 0 && (
          <Panel title="Erasure requests">
            {erasure.map((e) => (
              <p key={e.id} className="text-[13px]">
                {fmtDateTime(e.requestedAt)}: <Badge tone={e.status === "pending" ? "warn" : "neutral"}>{e.status}</Badge>
              </p>
            ))}
          </Panel>
        )}
        <Notice tone="info">Patients can also give or withdraw teaching and research consent, and ask for erasure, from the privacy screen of their app.</Notice>
      </div>
    </div>
  );
}
