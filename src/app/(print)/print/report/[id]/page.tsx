import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { SCALE_LABEL, VIEW_LABEL } from "@/lib/constants";
import { clinicDetails, clinicOfPatient } from "@/lib/clinics";
import { Letterhead } from "@/components/letterhead";
import { alignStyle } from "@/components/photo-frame";
import { daysBetween, fmtDate, fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Progress report" };

/**
 * The printable progress report. It opens only through the export check,
 * which logs the export first (the `log` id must match a recent entry).
 */
export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ a?: string; b?: string; log?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await db();
  const p = s.patients.find((x) => x.id === id && x.status !== "erased");
  const log = s.exportLog.find((e) => e.id === Number(sp.log) && e.patientId === id);
  if (!p || !can(user, "export")) notFound();
  if (!log || daysBetween(log.at, new Date()) > 0) {
    return (
      <div className="print-sheet">
        <p className="text-[14px] text-ink">This report has to be opened through Export on the Compare screen, so the export is checked and logged.</p>
      </div>
    );
  }
  const a = s.photos.find((x) => x.id === Number(sp.a) && x.patientId === id);
  const b = s.photos.find((x) => x.id === Number(sp.b) && x.patientId === id);
  if (!a || !b) notFound();
  const [before, after] = a.takenAt <= b.takenAt ? [a, b] : [b, a];
  const doctor = s.users.find((u) => u.id === p.doctorId);
  const grades = s.gradings.filter((g) => g.patientId === id).sort((x, y) => x.date.localeCompare(y.date));
  const dx = s.caseSheets.filter((c) => c.patientId === id).sort((x, y) => y.visitDate.localeCompare(x.visitDate))[0];
  const plan = s.plans.find((pl) => pl.patientId === id && pl.active);
  const release = s.releases.find((r) => r.beforePhotoId === before.id && r.afterPhotoId === after.id);

  return (
    <article className="print-sheet text-[12.5px] text-ink">
      <Letterhead clinic={clinicDetails(clinicOfPatient(s, p))} title="Hair progress report" />
      <section className="mb-[14px] grid grid-cols-2 gap-[6px] text-[12.5px]">
        <p><span className="text-ink-3">Patient: </span><span className="font-semibold">{p.name}</span> ({p.age} / {p.sex})</p>
        <p><span className="text-ink-3">UHID: </span>{p.uhid}</p>
        <p><span className="text-ink-3">Diagnosis: </span>{dx?.diagnosis ?? "–"}</p>
        <p><span className="text-ink-3">Treating doctor: </span>{doctor?.name}</p>
      </section>
      <h2 className="mb-[8px] text-[13px] font-semibold">{VIEW_LABEL[before.view]}: {daysBetween(before.takenAt, after.takenAt)} days apart</h2>
      <div className="grid grid-cols-2 gap-[10px]">
        {[before, after].map((ph, i) => (
          <figure key={ph.id} className="avoid-break">
            <div className="aspect-[4/3] overflow-hidden rounded-[6px] border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${ph.id}`} alt="" className="h-full w-full object-cover" style={alignStyle(ph, true)} />
            </div>
            <figcaption className="mt-[4px] text-[11.5px] text-ink-2">{i === 0 ? "Before" : "After"} · {fmtDate(ph.takenAt)} · {ph.source === "home" ? "home photo" : "clinic photo"}</figcaption>
          </figure>
        ))}
      </div>
      <p className="mt-[6px] text-[11px] text-ink-3">Photos aligned for scale, tilt and position so the comparison is like for like.</p>
      {release && (
        <section className="mt-[14px] avoid-break">
          <h3 className="mb-[4px] text-[12.5px] font-semibold">Doctor&rsquo;s note</h3>
          <p>{release.note}</p>
        </section>
      )}
      {grades.length > 0 && (
        <section className="mt-[14px] avoid-break">
          <h3 className="mb-[4px] text-[12.5px] font-semibold">Grades recorded by the doctor</h3>
          <p>{grades.map((g) => `${fmtDate(g.date)}: ${SCALE_LABEL[g.scale]} ${g.value}`).join(" · ")}</p>
        </section>
      )}
      {plan && (
        <section className="mt-[14px] avoid-break">
          <h3 className="mb-[4px] text-[12.5px] font-semibold">Current plan</h3>
          <p>{plan.items.map((i) => `${i.name} (${i.dose}, ${i.times.join(" and ")})`).join("; ")}</p>
        </section>
      )}
      <footer className="mt-[28px] border-t border-line pt-[8px] text-[11px] text-ink-3">
        Exported {fmtDateTime(log.at)} by {log.by} · purpose: {log.purpose} · export #{log.id}. Confidential medical record. Not for advertising or publicity.
      </footer>
    </article>
  );
}
