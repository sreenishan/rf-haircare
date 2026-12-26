import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { isOverdue } from "@/lib/hair";
import { bookReview } from "@/app/actions/reviews";
import { Panel, EmptyState } from "@/components/ui/panel";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldGrid, Input, Select } from "@/components/ui/field";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { ReviewActions } from "@/components/review-actions";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { addDays, fmtDate, fmtDateTime, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PatientReviewsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const { error } = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id)!;
  const reviews = s.reviews.filter((r) => r.patientId === id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const back = `/patients/${id}/reviews`;
  const canBook = CAN.reviews.includes(user.role);

  return (
    <div className="grid grid-cols-12 gap-[20px]">
      <div className="col-span-12 xl:col-span-8">
        <ErrorBanner message={error} />
        <Panel title="Reviews" bodyClassName="p-0">
          {reviews.length === 0 ? (
            <EmptyState title="No reviews booked" message="Reviews are booked at the doctor's set points on enrolment." />
          ) : (
            <Table>
              <THead>
                <tr><TH>Review</TH><TH>Date</TH><TH>Mode</TH><TH>Status</TH><TH className="text-right">Action</TH></tr>
              </THead>
              <TBody>
                {reviews.map((r) => (
                  <TR key={r.id}>
                    <TD>
                      <div className="font-medium">{r.label}</div>
                      {r.outcome && <div className="max-w-[340px] whitespace-normal text-[12px] text-ink-3">{r.outcome}</div>}
                    </TD>
                    <TD className="whitespace-nowrap">
                      {fmtDate(r.dueDate)}{r.slot ? `, ${r.slot}` : ""}
                      {r.attendedAt && <div className="text-[12px] text-ink-3">Seen {fmtDateTime(r.attendedAt)}</div>}
                    </TD>
                    <TD><Badge tone={r.mode === "online" ? "info" : "neutral"}>{r.mode === "online" ? "Online" : "In clinic"}</Badge></TD>
                    <TD>{isOverdue(r) ? <Badge tone="critical" dot>Overdue</Badge> : <StatusBadge status={r.status} />}</TD>
                    <TD className="text-right">{canBook && p.status === "active" ? <ReviewActions review={r} back={back} role={user.role} /> : null}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Panel>
      </div>
      <div className="col-span-12 space-y-[20px] xl:col-span-4">
        {canBook && p.status === "active" && (
          <Panel title="Book an extra review">
            <form action={bookReview}>
              <input type="hidden" name="patientId" value={id} />
              <input type="hidden" name="back" value={back} />
              <FieldGrid>
                <Field label="Label" span={12}>
                  <Input name="label" defaultValue="Extra review" maxLength={60} />
                </Field>
                <Field label="Date" required span={7}>
                  <Input type="date" name="date" required min={isoDay()} defaultValue={isoDay(addDays(new Date(), 7))} />
                </Field>
                <Field label="Time" required span={5}>
                  <Input type="time" name="slot" required defaultValue="11:00" />
                </Field>
                <Field label="Mode" span={12}>
                  <Select name="mode" defaultValue="in_clinic">
                    <option value="in_clinic">In clinic</option>
                    <option value="online">Online video review</option>
                  </Select>
                </Field>
              </FieldGrid>
              <Button type="submit" className="mt-[16px] w-full">Book review</Button>
            </form>
          </Panel>
        )}
        <Notice tone="info">
          Standard reviews are booked at {s.templates.reviewWeeks.join(", ")} weeks. Missed reviews are flagged on the dashboard and the scheduler until rebooked.
        </Notice>
      </div>
    </div>
  );
}
