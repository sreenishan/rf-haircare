import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { saveClinicIntake } from "@/app/actions/patients";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { IntakeFields } from "@/components/intake-form";
import { ErrorBanner, KV } from "@/components/form-bits";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function IntakePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { edit, error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const intakes = s.intakes.filter((x) => x.patientId === id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const latest = intakes[0];
  const canEdit = CAN.enrol.includes(user.role);
  const join = (a: string[]) => (a.length ? a.join(", ") : <Unanswered />);
  const yesNo = (a: string) => (a === "yes" ? "Yes" : a === "no" ? "No" : <Unanswered />);

  if (edit && canEdit) {
    return (
      <Panel title={latest ? "Update the history" : "Write the history"} className="max-w-[960px]">
        <ErrorBanner message={error} />
        <form action={saveClinicIntake}>
          <input type="hidden" name="patientId" value={id} />
          <IntakeFields initial={latest?.answers} sex={p.sex} />
          <div className="mt-[24px] flex justify-end gap-[8px] border-t border-line pt-[20px]">
            <Link href={`/patients/${id}/intake`} className={buttonVariants({ variant: "ghost" })}>Cancel</Link>
            <Button type="submit">Save intake</Button>
          </div>
        </form>
      </Panel>
    );
  }

  return (
    <Panel
      title="Hair history"
      actions={
        <>
          {latest && <Badge tone={latest.source === "app" ? "accent" : "neutral"}>{latest.source === "app" ? "Filled by patient in the app" : "Recorded at the clinic"}</Badge>}
          {canEdit && <Link href={`/patients/${id}/intake?edit=1`} className={buttonVariants({ variant: "secondary", size: "sm" })}>{latest ? "Update" : "Write the history"}</Link>}
        </>
      }
      className="max-w-[960px]"
    >
      {!latest ? (
        <EmptyState title="No history yet" message="Patients usually fill this in the app before the first visit. Staff can also record it at the desk." />
      ) : (
        <>
          <p className="mb-[8px] text-[12.5px] text-ink-3">Submitted {fmtDateTime(latest.submittedAt)}</p>
          <dl className="divide-y divide-line">
            <KV label="Chief concern">{latest.answers.chiefConcern}</KV>
            <KV label="Onset / duration">{latest.answers.onset} · {latest.answers.duration}</KV>
            <KV label="Pattern noticed">{latest.answers.pattern || <Unanswered />}</KV>
            <KV label="Family history">{join(latest.answers.familyHistory)}</KV>
            <KV label="Recent illness">{join(latest.answers.recentIllness)}</KV>
            {p.sex === "F" && <KV label="Childbirth, last 12 months">{yesNo(latest.answers.childbirthLast12m)}</KV>}
            <KV label="Crash diet">{yesNo(latest.answers.crashDiet)}</KV>
            <KV label="Thyroid / PCOS symptoms">{join(latest.answers.thyroidPcos)}</KV>
            <KV label="Medicines">{latest.answers.medicines || <Unanswered />}</KV>
            <KV label="Scalp symptoms">{join(latest.answers.scalpSymptoms)}</KV>
            <KV label="Hair-care habits">{join(latest.answers.hairCare)}</KV>
            {latest.answers.notes && <KV label="Notes">{latest.answers.notes}</KV>}
          </dl>
          {intakes.length > 1 && <p className="mt-[12px] text-[12px] text-ink-3">{intakes.length - 1} earlier version(s) kept in the record.</p>}
        </>
      )}
    </Panel>
  );
}

function Unanswered() {
  return <span className="text-ink-3">Not answered</span>;
}
