import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { scalesFor, SCALE_LABEL } from "@/lib/constants";
import { saveCaseSheet, saveGrading } from "@/app/actions/clinical";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldGrid, FormSection, Input, Select, Textarea } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { CheckChips, ErrorBanner, KV, Notice, RadioChips } from "@/components/form-bits";
import { GradingFields } from "@/components/grading-form";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CaseSheetPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { new: isNew, error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const sheets = s.caseSheets.filter((c) => c.patientId === id).sort((a, b) => b.signedAt.localeCompare(a.signedAt));
  const grades = s.gradings.filter((g) => g.patientId === id).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const canWrite = CAN.clinicalWrite.includes(user.role);
  const docName = (uid: number) => s.users.find((u) => u.id === uid)?.name ?? "–";
  const t = s.templates;

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 space-y-[20px] xl:col-span-8">
        <ErrorBanner message={error} />
        {isNew && canWrite ? (
          <Panel title="New hair case sheet">
            <form action={saveCaseSheet}>
              <input type="hidden" name="patientId" value={id} />
              <FormSection title="Examination">
                <FieldGrid>
                  <Field label="Pull test" required span={6}>
                    <RadioChips name="pullTest" required selected="negative" options={[{ value: "negative", label: "Negative" }, { value: "positive", label: "Positive" }]} />
                  </Field>
                  <Field label="Hairs pulled out (of about 60)" span={6}>
                    <Input name="pullTestHairs" type="number" min={0} max={60} />
                  </Field>
                </FieldGrid>
                <div className="mt-[16px]">
                  <p className="mb-[8px] text-[12.5px] font-medium text-ink-2">Scalp findings</p>
                  <CheckChips name="scalpFindings" options={t.scalpFindings} />
                </div>
                <FieldGrid className="mt-[16px]">
                  <Field label="Trichoscopy notes" span={12} hint="Upload the dermatoscope image under Photos, view Trichoscopy.">
                    <Textarea name="trichoscopy" maxLength={1000} />
                  </Field>
                </FieldGrid>
              </FormSection>
              <FormSection title="Assessment">
                <FieldGrid>
                  <Field label="Diagnosis" required span={12} hint={t.diagnoses.length ? "From your own pick-list in Clinical Templates." : "Your diagnosis pick-list is empty. Add diagnoses under Clinical Templates first."}>
                    <Select name="diagnosis" required defaultValue="">
                      <option value="" disabled>Choose</option>
                      {t.diagnoses.map((d) => <option key={d}>{d}</option>)}
                    </Select>
                  </Field>
                  <Field label="Notes and counselling" span={12}>
                    <Textarea name="notes" maxLength={2000} />
                  </Field>
                </FieldGrid>
              </FormSection>
              <div className="mt-[24px] flex justify-end gap-[8px] border-t border-line pt-[20px]">
                <Link href={`/patients/${id}/case-sheet`} className={buttonVariants({ variant: "ghost" })}>Cancel</Link>
                <Button type="submit">Sign case sheet</Button>
              </div>
            </form>
          </Panel>
        ) : null}

        <Panel
          title="Case sheets"
          actions={canWrite && !isNew && <Link href={`/patients/${id}/case-sheet?new=1`} className={buttonVariants({ size: "sm" })}>New case sheet</Link>}
          bodyClassName="p-0"
        >
          {sheets.length === 0 ? (
            <EmptyState title="No case sheet yet" message="The doctor records the examination, trichoscopy and diagnosis at the first visit." />
          ) : (
            <ul className="divide-y divide-line">
              {sheets.map((c) => (
                <li key={c.id} className="px-[20px] py-[16px]">
                  <div className="mb-[6px] flex flex-wrap items-center gap-[8px]">
                    <span className="text-[14px] font-semibold text-ink">{fmtDate(c.visitDate)}</span>
                    <Badge tone="ok">Signed</Badge>
                    <span className="text-[12.5px] text-ink-3">{docName(c.doctorId)} · {fmtDateTime(c.signedAt)}</span>
                  </div>
                  <dl className="divide-y divide-line">
                    <KV label="Diagnosis"><span className="font-medium">{c.diagnosis}</span></KV>
                    <KV label="Pull test">{c.pullTest === "positive" ? "Positive" : "Negative"}{c.pullTestHairs !== undefined ? ` (${c.pullTestHairs} hairs)` : ""}</KV>
                    <KV label="Scalp findings">{c.scalpFindings.length ? c.scalpFindings.join(", ") : "–"}</KV>
                    <KV label="Trichoscopy">{c.trichoscopy || "–"}</KV>
                    {c.notes && <KV label="Notes">{c.notes}</KV>}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="col-span-12 space-y-[20px] xl:col-span-4">
        {canWrite ? (
          <Panel title="Record a grade">
            <form action={saveGrading} className="space-y-[14px]">
              <input type="hidden" name="patientId" value={id} />
              <GradingFields scales={scalesFor(p.pattern)} />
              <Button type="submit" className="w-full">Save grade</Button>
            </form>
          </Panel>
        ) : (
          <Notice tone="info">Only the doctor records case sheets and grades.</Notice>
        )}
        <Panel title="Grade history" bodyClassName="p-0">
          {grades.length === 0 ? (
            <EmptyState title="Not graded" message="Grades recorded at each review show the trend here." />
          ) : (
            <Table density="compact">
              <THead>
                <tr><TH>Date</TH><TH>Scale</TH><TH>Grade</TH></tr>
              </THead>
              <TBody>
                {grades.map((g) => (
                  <TR key={g.id}>
                    <TD>{fmtDate(g.date)}</TD>
                    <TD className="text-ink-2">{SCALE_LABEL[g.scale]}</TD>
                    <TD className="font-medium">
                      {g.value}
                      {g.saltRegions && <div className="text-[11.5px] font-normal text-ink-3">V {g.saltRegions.vertex}% · P {g.saltRegions.posterior}% · R {g.saltRegions.right}% · L {g.saltRegions.left}%</div>}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Panel>
        <Notice tone="info">
          Grades are set by the doctor. Automated grade suggestions are held back until a regulatory review under CDSCO&rsquo;s medical device software guidance.
        </Notice>
      </div>
    </div>
  );
}
