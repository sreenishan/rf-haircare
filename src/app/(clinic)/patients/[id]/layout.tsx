import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { hasConsent, weekOfCare } from "@/lib/hair";
import { PATTERN_LABEL, SCALE_LABEL } from "@/lib/constants";
import { RecordTabs } from "@/components/record-tabs";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const p = (await db()).patients.find((x) => x.id === id);
  return { title: p && p.status !== "erased" ? p.name : "Patient" };
}

export default async function PatientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  await requireUser();
  const id = Number((await params).id);
  const s = await db();
  const p = s.patients.find((x) => x.id === id);
  if (!p || p.status === "erased") notFound();
  const doctor = s.users.find((u) => u.id === p.doctorId);
  const grade = s.gradings.filter((g) => g.patientId === id).sort((a, b) => b.date.localeCompare(a.date))[0];
  const dx = s.caseSheets.filter((c) => c.patientId === id).sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0]?.diagnosis;
  const clinical = hasConsent(s, id, "clinical_record");

  return (
    <>
      <div className="mb-[8px] text-[12.5px] text-ink-3">
        <Link href="/patients" className="hover:text-accent">Hair patients</Link> / {p.name}
      </div>
      <section className="mb-[16px] rounded-[12px] border border-line bg-white px-[20px] py-[16px] shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start gap-[16px]">
          <span className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-full bg-accent-soft text-[15px] font-semibold text-accent">
            {initials(p.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-[8px]">
              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{p.name}</h1>
              <StatusBadge status={p.status} />
              {!clinical && <Badge tone="critical">Clinical consent withdrawn</Badge>}
            </div>
            <p className="mt-[2px] text-[13px] text-ink-3">
              <span className="font-mono text-[12.5px] text-ink-2">{p.uhid}</span> · {p.age} / {p.sex} · {p.phone} · {p.city}
              {p.abhaNumber && <> · ABHA {p.abhaNumber}</>}
            </p>
          </div>
        </div>
        <dl className="mt-[14px] grid grid-cols-2 gap-x-[24px] gap-y-[10px] border-t border-line pt-[12px] sm:grid-cols-3 lg:grid-cols-6">
          <HeaderStat label="Diagnosis" value={dx ?? "Not yet recorded"} wide />
          <HeaderStat label="Pattern" value={PATTERN_LABEL[p.pattern]} />
          <HeaderStat label="Latest grade" value={grade ? `${SCALE_LABEL[grade.scale]} ${grade.value}` : "Not graded"} />
          <HeaderStat label="Week of care" value={p.status === "active" ? `Week ${weekOfCare(p)}` : "–"} />
          <HeaderStat label="Doctor" value={doctor?.name ?? "–"} />
        </dl>
      </section>
      <RecordTabs patientId={p.id} />
      {children}
    </>
  );
}

function HeaderStat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2 min-w-0" : "min-w-0"}>
      <dt className="microlabel">{label}</dt>
      <dd className="mt-[3px] truncate text-[13.5px] font-medium text-ink" title={value}>{value}</dd>
    </div>
  );
}
