import Link from "next/link";
import { UserPlus } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { declineReferral } from "@/app/actions/patients";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { StatusBadge } from "@/components/ui/badge";
import { Table, TBody, TD, TDCode, TH, THead, TR } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { Notice } from "@/components/form-bits";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Skin referrals" };

export default async function ReferralsPage() {
  const user = await requireUser();
  const s = await db();
  const pending = s.skinReferrals.filter((r) => r.status === "pending").sort((a, b) => b.referredAt.localeCompare(a.referredAt));
  const closed = s.skinReferrals.filter((r) => r.status !== "pending").sort((a, b) => b.referredAt.localeCompare(a.referredAt));
  const canEnrol = CAN.enrol.includes(user.role);

  return (
    <>
      <PageHeader
        title="Skin module referrals"
        breadcrumb={<Link href="/patients" className="hover:text-accent">Hair patients</Link>}
        subtitle="Skin patients who answered yes to “Hair or scalp concerns?” in the Skin intake."
      />
      <Notice tone="accent" className="mb-[20px]">
        The Skin intake now carries one extra question. Every yes lands here so the clinic can offer the hair service to patients it already treats.
      </Notice>

      <Panel title={`Waiting (${pending.length})`} bodyClassName="p-0" className="mb-[20px]">
        {pending.length === 0 ? (
          <EmptyState icon={<UserPlus />} title="No referrals waiting" message="Patients who answer yes to &ldquo;Hair or scalp concerns?&rdquo; in the RF Health Skin module appear here once it is connected. Until then, enrol patients directly from Hair patients." />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Patient</TH>
                <TH>UHID</TH>
                <TH>Concern</TH>
                <TH>Referred</TH>
                <TH className="text-right">Action</TH>
              </tr>
            </THead>
            <TBody>
              {pending.map((r) => (
                <TR key={r.id}>
                  <TD>
                    <div className="font-medium">{r.name}</div>
                    <div className="text-[12px] text-ink-3">{r.age} / {r.sex} · {r.phone}</div>
                  </TD>
                  <TDCode>{r.uhid}</TDCode>
                  <TD className="min-w-[220px] whitespace-normal">{r.concern}</TD>
                  <TD>
                    {fmtDateTime(r.referredAt)}
                    <div className="text-[12px] text-ink-3">{r.referredBy}</div>
                  </TD>
                  <TD className="text-right">
                    {canEnrol ? (
                      <div className="flex justify-end gap-[6px]">
                        <form action={declineReferral}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="reason" value="Patient not interested" />
                          <button type="submit" className={buttonVariants({ variant: "ghost", size: "sm" })}>Not interested</button>
                        </form>
                        <Link href={`/patients/new?referral=${r.id}`} className={buttonVariants({ size: "sm" })}>Enrol</Link>
                      </div>
                    ) : (
                      <span className="text-[12.5px] text-ink-3">Staff or doctor enrols</span>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      <Panel title="Handled" bodyClassName="p-0">
        <Table density="compact">
          <THead>
            <tr>
              <TH>Patient</TH>
              <TH>Concern</TH>
              <TH>Referred</TH>
              <TH>Outcome</TH>
            </tr>
          </THead>
          <TBody>
            {closed.map((r) => (
              <TR key={r.id}>
                <TD>{r.patientId ? <Link href={`/patients/${r.patientId}`} className="font-medium hover:text-accent">{r.name}</Link> : r.name}</TD>
                <TD className="text-ink-2">{r.concern}</TD>
                <TD className="text-ink-2">{fmtDateTime(r.referredAt)}</TD>
                <TD><StatusBadge status={r.status} /></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>
    </>
  );
}
