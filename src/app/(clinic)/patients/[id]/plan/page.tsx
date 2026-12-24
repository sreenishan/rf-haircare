import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { activePlan, adherence } from "@/lib/hair";
import { savePlan } from "@/app/actions/clinical";
import { saveRegimenTemplate } from "@/app/actions/templates";
import { Input } from "@/components/ui/field";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { RegimenBuilder } from "@/components/regimen-builder";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { edit, error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const plan = activePlan(s, id);
  const history = s.plans.filter((x) => x.patientId === id && x.id !== plan?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const canWrite = CAN.clinicalWrite.includes(user.role);
  const adh = adherence(s, id, 28);

  if (edit && canWrite) {
    return (
      <Panel title={plan ? "Change the treatment" : "Write the treatment"} className="max-w-[1080px]">
        <ErrorBanner message={error} />
        <Notice tone="accent" className="mb-[18px]">Saving replaces the current treatment. App reminders and dose logging follow the new one from today.</Notice>
        <form action={savePlan}>
          <input type="hidden" name="patientId" value={id} />
          <RegimenBuilder
            templates={s.templates}
            initial={plan?.items ?? []}
            initialName={plan?.regimenName ?? ""}
            initialLabs={plan?.labs ?? []}
            initialAdvice={plan?.advice ?? "Apply on a dry scalp. Do not stop early: results take three to six months."}
          />
          <div className="mt-[24px] flex justify-end gap-[8px] border-t border-line pt-[20px]">
            <Link href={`/patients/${id}/plan`} className={buttonVariants({ variant: "ghost" })}>Cancel</Link>
            <Button type="submit">Save treatment</Button>
          </div>
        </form>
      </Panel>
    );
  }

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 space-y-[20px] xl:col-span-8">
        <Panel
          title={plan ? plan.regimenName : "Treatment"}
          actions={
            <>
              {plan && <Link href={`/print/prescription/${plan.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>Print prescription</Link>}
              {canWrite && <Link href={`/patients/${id}/plan?edit=1`} className={buttonVariants({ size: "sm" })}>{plan ? "Change treatment" : "Write treatment"}</Link>}
            </>
          }
          bodyClassName="p-0"
        >
          {!plan ? (
            <EmptyState title="No treatment yet" message={p.status === "active" ? "The doctor writes the regimen here; the app turns it into daily reminders." : "This patient's care is not active."} />
          ) : (
            <>
              <Table>
                <THead>
                  <tr><TH>Item</TH><TH>Dose</TH><TH>Reminders</TH><TH>For</TH></tr>
                </THead>
                <TBody>
                  {plan.items.map((it) => (
                    <TR key={it.name}>
                      <TD>
                        <div className="font-medium">{it.name}</div>
                        <div className="text-[12px] text-ink-3"><span className="capitalize">{it.kind}</span>{it.instructions ? ` · ${it.instructions}` : ""}</div>
                      </TD>
                      <TD className="text-ink-2">{it.dose}</TD>
                      <TD className="text-ink-2">
                        {it.times.join(", ")}
                        <div className="text-[12px] text-ink-3">{it.weekdays ? it.weekdays.map((d) => DAYS[d]).join(", ") : "Every day"}</div>
                      </TD>
                      <TD className="text-ink-2">{it.durationDays} days</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="space-y-[10px] border-t border-line px-[20px] py-[14px] text-[13.5px]">
                <p><span className="text-ink-3">Lab tests: </span>{plan.labs.length ? plan.labs.join(", ") : "None ordered"}</p>
                {plan.advice && <p><span className="text-ink-3">Advice: </span>{plan.advice}</p>}
                <p className="text-[12px] text-ink-3">Prescribed {fmtDate(plan.createdAt)} by {s.users.find((u) => u.id === plan.doctorId)?.name}</p>
              </div>
              {canWrite && (
                <form action={saveRegimenTemplate} className="flex flex-wrap items-center gap-[8px] border-t border-line px-[20px] py-[12px]">
                  <input type="hidden" name="planId" value={plan.id} />
                  <Input name="name" defaultValue={plan.regimenName} aria-label="Template name" className="h-[30px] max-w-[280px] text-[12.5px]" required minLength={3} />
                  <Button type="submit" variant="secondary" size="sm">Save as template</Button>
                </form>
              )}
            </>
          )}
        </Panel>

        {history.length > 0 && (
          <Panel title="Earlier treatments" bodyClassName="p-0">
            <Table density="compact">
              <THead><tr><TH>Date</TH><TH>Regimen</TH><TH>Items</TH></tr></THead>
              <TBody>
                {history.map((h) => (
                  <TR key={h.id}>
                    <TD>{fmtDate(h.createdAt)}</TD>
                    <TD>{h.regimenName}</TD>
                    <TD className="text-ink-2">{h.items.map((i) => i.name).join(", ")}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Panel>
        )}
      </div>
      <div className="col-span-12 space-y-[20px] xl:col-span-4">
        <Panel title="Doses taken, last 28 days">
          {p.appActivatedAt && plan ? (
            <>
              <p className="text-[28px] font-semibold leading-none tnum">{adh.pct}%</p>
              <p className="mt-[6px] text-[12.5px] text-ink-3">{adh.logged} of {adh.due} doses logged in the app · {adh.daysWithAll} days fully on plan</p>
              <div className="mt-[10px]">
                <Badge tone={adh.pct >= 70 ? "ok" : adh.pct >= 50 ? "warn" : "critical"}>{adh.pct >= 70 ? "On plan" : adh.pct >= 50 ? "Partly on plan" : "Needs a conversation"}</Badge>
              </div>
            </>
          ) : (
            <p className="text-[13px] text-ink-3">Adherence shows once the patient activates the app and a plan is active.</p>
          )}
        </Panel>
        <Notice tone="info">Regimens and lab panels come from the doctor&rsquo;s own templates. The software never picks a drug or a diagnosis.</Notice>
      </div>
    </div>
  );
}
