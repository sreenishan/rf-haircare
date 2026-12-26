import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { clinicDetails, clinicOfPatient } from "@/lib/clinics";
import { requireUser } from "@/lib/auth";
import { Letterhead } from "@/components/letterhead";
import { fmtDate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Prescription" };

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default async function PrescriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  await requireUser();
  const s = await db();
  const plan = s.plans.find((x) => x.id === id);
  if (!plan) notFound();
  const p = s.patients.find((x) => x.id === plan.patientId);
  if (!p || p.status === "erased") notFound();
  const doctor = s.users.find((u) => u.id === plan.doctorId);
  const dx = s.caseSheets.filter((c) => c.patientId === p.id).sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0];
  return (
    <>
    {!doctor?.registrationNo && (
      <p role="status" className="no-print mx-auto mb-[14px] max-w-[210mm] rounded-[12px] bg-[#fdf0d8] px-[16px] py-[11px] text-[15px] text-[#7d4205]">
        The doctor&rsquo;s registration number is missing. {doctor?.name ?? "The doctor"} adds it under My account, and it prints on every prescription.
      </p>
    )}
    <article className="print-sheet text-[12.5px] text-ink">
      <Letterhead clinic={clinicDetails(clinicOfPatient(s, p))} title="Prescription" />
      <section className="mb-[14px] grid grid-cols-2 gap-[6px]">
        <p><span className="text-ink-3">Patient: </span><span className="font-semibold">{p.name}</span> ({p.age} / {p.sex})</p>
        <p><span className="text-ink-3">UHID: </span>{p.uhid}</p>
        <p><span className="text-ink-3">Date: </span>{fmtDate(plan.createdAt)}</p>
        <p><span className="text-ink-3">Diagnosis: </span>{dx?.diagnosis ?? "–"}</p>
      </section>
      <p className="mb-[6px] text-[18px] font-semibold">Rx</p>
      <ol className="list-decimal space-y-[8px] pl-[20px]">
        {plan.items.map((i) => (
          <li key={i.name}>
            <span className="font-semibold">{i.name}</span> · {i.dose} · at {i.times.join(", ")}
            {i.weekdays ? ` on ${i.weekdays.map((d) => DAYS[d]).join(", ")}` : " daily"} · {i.durationDays} days
            {i.instructions && <div className="text-ink-2">{i.instructions}</div>}
          </li>
        ))}
      </ol>
      {plan.labs.length > 0 && (
        <section className="mt-[16px]">
          <h3 className="font-semibold">Investigations</h3>
          <p>{plan.labs.join(", ")}</p>
        </section>
      )}
      {plan.advice && (
        <section className="mt-[12px]">
          <h3 className="font-semibold">Advice</h3>
          <p>{plan.advice}</p>
        </section>
      )}
      <div className="mt-[48px] text-right">
        <div className="inline-block min-w-[190px] text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {doctor?.signatureFile && <img src={`/api/signature/${doctor.id}?v=${doctor.signatureFile}`} alt={`Signature of ${doctor.name}`} className="mx-auto h-[62px] w-[190px] object-contain" />}
          <div className="border-t border-ink pt-[4px]">
            <p className="font-semibold">{doctor?.name}</p>
            {(doctor?.qualifications || doctor?.title) && <p className="text-[11px] text-ink-2">{doctor.qualifications || doctor.title}</p>}
            {doctor?.speciality && <p className="text-[11px] text-ink-2">{doctor.speciality}</p>}
            {doctor?.registrationNo && <p className="text-[11px] text-ink-2">Reg. No. {doctor.registrationNo}</p>}
          </div>
        </div>
      </div>
    </article>
    </>
  );
}
