import Link from "next/link";
import { Plus, Search, Users } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { adherence, baselineStatus, needsRebooking, nextReview, weekOfCare } from "@/lib/hair";
import { PATTERN_LABEL } from "@/lib/constants";
import { PageHeader, Panel, EmptyState } from "@/components/ui/panel";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Table, TBody, TD, TDCode, TH, THead, TR } from "@/components/ui/table";
import { buttonVariants } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { fmtDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hair patients" };

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; doctor?: string; flag?: string }>;
}) {
  const user = await requireUser();
  const { q = "", status = "active", doctor = "", flag = "" } = await searchParams;
  const s = await db();
  const doctors = s.users.filter((u) => u.role === "doctor");
  const query = q.trim().toLowerCase();

  const rows = s.patients
    .filter((p) => p.status !== "erased")
    .filter((p) => (status === "all" ? true : p.status === status))
    .filter((p) => (doctor ? p.doctorId === Number(doctor) : true))
    .filter((p) => !query || p.name.toLowerCase().includes(query) || p.uhid.toLowerCase().includes(query) || p.phone.includes(query))
    .map((p) => {
      const next = nextReview(s, p.id);
      const overdue = s.reviews.some((r) => r.patientId === p.id && needsRebooking(r));
      return { p, base: baselineStatus(s, p), next, overdue, adh: p.appActivatedAt ? adherence(s, p.id, 14) : null };
    })
    .filter((r) => (flag === "baseline" ? !r.base.complete : flag === "overdue" ? r.overdue : flag === "noapp" ? !r.p.appActivatedAt : true))
    .sort((a, b) => b.p.enrolledAt.localeCompare(a.p.enrolledAt));

  const canEnrol = CAN.enrol.includes(user.role);
  const doctorName = (id: number) => doctors.find((d) => d.id === id)?.name.replace("Dr. ", "Dr ") ?? "–";

  return (
    <>
      <PageHeader
        title="Hair patients"
        subtitle={`${rows.length} shown · every patient in the hair service, from first visit to six-month review`}
        actions={
          canEnrol && (
            <>
              <Link href="/patients/referrals" className={buttonVariants({ variant: "secondary" })}>Skin referrals</Link>
              <Link href="/patients/new" className={buttonVariants()}>
                <Plus size={16} /> Enrol patient
              </Link>
            </>
          )
        }
      />

      <Panel bodyClassName="p-0">
        <form className="flex flex-wrap items-end gap-[12px] border-b border-line px-[20px] py-[14px]" role="search">
          <div className="relative min-w-[220px] flex-1">
            <Search size={15} className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-ink-3" />
            <Input name="q" defaultValue={q} placeholder="Search name, UHID or mobile" aria-label="Search patients" className="pl-[34px]" />
          </div>
          <Select name="status" defaultValue={status} aria-label="Care status" className="w-auto min-w-[150px] max-sm:w-full">
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="discontinued">Discontinued</option>
            <option value="all">All statuses</option>
          </Select>
          <Select name="doctor" defaultValue={doctor} aria-label="Doctor" className="w-auto min-w-[190px] max-sm:w-full">
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
          <Select name="flag" defaultValue={flag} aria-label="Needs" className="w-auto min-w-[200px] max-sm:w-full">
            <option value="">Any follow-up state</option>
            <option value="baseline">Baseline photos incomplete</option>
            <option value="overdue">Review missed or overdue</option>
            <option value="noapp">App not activated</option>
          </Select>
          <button type="submit" className={buttonVariants({ variant: "secondary" })}>Apply</button>
        </form>

        {rows.length === 0 ? (
          <EmptyState
            icon={<Users />}
            title="No hair patients match"
            message="Clear the filters, or enrol a new patient from a Skin referral or a walk-in."
            action={canEnrol && <Link href="/patients/new" className={buttonVariants()}>Enrol patient</Link>}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Patient</TH>
                <TH>UHID</TH>
                <TH>Pattern</TH>
                <TH>Doctor</TH>
                <TH>Week</TH>
                <TH>Baseline photos</TH>
                <TH>App adherence (14 d)</TH>
                <TH>Next review</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map(({ p, base, next, overdue, adh }) => (
                <TR key={p.id} clickable>
                  <TD>
                    <Link href={`/patients/${p.id}`} className="font-medium text-ink hover:text-accent">{p.name}</Link>
                    <div className="text-[12px] text-ink-3">{p.age} / {p.sex} · {p.city}</div>
                  </TD>
                  <TDCode>{p.uhid}</TDCode>
                  <TD className="text-ink-2">{PATTERN_LABEL[p.pattern]}</TD>
                  <TD className="text-ink-2">{doctorName(p.doctorId)}</TD>
                  <TD className="tnum">{p.status === "active" ? weekOfCare(p) : "–"}</TD>
                  <TD>
                    {base.complete ? (
                      <Badge tone="ok" dot>Complete</Badge>
                    ) : (
                      <Badge tone="warn" dot>{base.need.length - base.missing.length} of {base.need.length}</Badge>
                    )}
                  </TD>
                  <TD>
                    {adh ? (
                      <span className={adh.pct >= 70 ? "text-ok" : adh.pct >= 50 ? "text-warn" : "text-critical"}>{adh.pct}%</span>
                    ) : (
                      <span className="text-ink-3">Not activated</span>
                    )}
                  </TD>
                  <TD>
                    {overdue ? (
                      <Badge tone="critical" dot>Missed</Badge>
                    ) : next ? (
                      <span className="whitespace-nowrap">{fmtDay(next.dueDate)} <span className="text-ink-3">· {next.label.replace(" review", "")}</span></span>
                    ) : (
                      <span className="text-ink-3">None booked</span>
                    )}
                  </TD>
                  <TD><StatusBadge status={p.status} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
