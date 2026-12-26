import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { clinicOfPatient } from "@/lib/clinics";
import { recordOpened } from "@/lib/activity";
import { activePlan, baselinePhotos, baselineStatus, hasConsent, weekOfCare } from "@/lib/hair";
import { careAction, careState, PROBLEM, progressPair } from "@/lib/patient-care";
import { SCALE_LABEL } from "@/lib/constants";
import { issueAppCode } from "@/app/actions/patients";
import { PhotoStage } from "@/components/patients/photo-stage";
import { RecordHead } from "@/components/patients/record-head";
import { RecordTabs } from "@/components/record-tabs";
import { softBtn } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const p = (await db()).patients.find((x) => x.id === id);
  return { title: p && p.status !== "erased" ? p.name : "Patient" };
}

const SEX = { M: "Male", F: "Female", O: "Other" };
const mint = cn(softBtn, "h-[48px] w-full bg-[#5df2a3] text-[#0b281c] hover:bg-[#86f8bb]");

export default async function PatientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const s = await db();
  const p = s.patients.find((x) => x.id === id);
  if (!p || p.status === "erased") notFound();
  await recordOpened(user, id);
  const doctor = s.users.find((u) => u.id === p.doctorId);
  const grade = s.gradings.filter((g) => g.patientId === id).sort((a, b) => b.date.localeCompare(a.date))[0];
  const dx = s.caseSheets.filter((c) => c.patientId === id).sort((a, b) => b.visitDate.localeCompare(a.visitDate))[0]?.diagnosis;
  const care = careState(s, p);
  const action = careAction(s, p, user);
  const photos = s.photos.filter((x) => x.patientId === id).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  const base = baselineStatus(s, p);
  const pair = progressPair(s, p);
  const problem = dx || (care.newcomer ? "Not examined yet" : PROBLEM[p.pattern]);
  const who = [`${p.age} years`, SEX[p.sex], p.city].filter(Boolean).join(", ");

  const facts: [string, string][] = [
    ["Problem", problem],
    ["Grade", grade ? `${SCALE_LABEL[grade.scale]} ${grade.value}` : "Not graded"],
    ...(p.status === "active" && !care.newcomer ? [["Week of treatment", String(weekOfCare(p))] as [string, string]] : []),
    ["Doctor", doctor?.name ?? "Not set"],
    ["Treatment", activePlan(s, id)?.regimenName ?? (s.plans.some((x) => x.patientId === id) ? "Stopped" : "Not started")],
    ["Next", care.line],
    ["Mobile", p.phone],
    ["Patient number", p.uhid],
    ...(s.all!.clinics.length > 1 ? [["Clinic", clinicOfPatient(s, p).name] as [string, string]] : []),
    ...(p.abhaNumber ? [["ABHA", p.abhaNumber] as [string, string]] : []),
  ];

  const badges = (
    <>
      {p.status !== "active" && <span className="rounded-full bg-[#fff] px-[10px] py-[3px] text-[13.5px] font-semibold text-[#164734]">{p.status === "completed" ? "Completed" : "Stopped"}</span>}
      {!hasConsent(s, id, "clinical_record") && <span className="rounded-full bg-[#fde8e7] px-[10px] py-[3px] text-[13.5px] font-semibold text-[#a11d1d]">No consent for the record</span>}
    </>
  );
  const main = !action ? null : action.href ? (
    <Link href={action.href} className={mint}>{action.label}</Link>
  ) : (
    <form action={issueAppCode}>
      <input type="hidden" name="patientId" value={id} />
      <button type="submit" className={mint}>{action.label}</button>
    </form>
  );

  return (
    <>
      <Link href="/patients" className="-ml-[4px] mb-[8px] inline-flex h-[40px] items-center gap-[4px] rounded-[10px] pl-[2px] pr-[10px] text-[14.5px] font-semibold text-accent hover:bg-[#f9ebca]">
        <ChevronLeft className="size-[19px]" aria-hidden /> All patients
      </Link>
      <RecordHead
        patientId={id}
        stage={
          <PhotoStage
            patientId={id}
            pattern={p.pattern}
            photos={photos}
            firstIds={[...baselinePhotos(s, p).values()].map((x) => x.id)}
            startView={pair?.after.view ?? base.need.find((v) => base.have.has(v))}
            captureHref={can(user, "photos") && p.status === "active" ? `/patients/${id}/photos/capture${base.missing[0] ? `?view=${base.missing[0]}` : ""}` : undefined}
          >
            <div className="flex flex-wrap items-center gap-[10px]">
              <h1 className="text-[27px] font-bold leading-[1.15] tracking-[-0.04em] text-white [overflow-wrap:anywhere] sm:text-[32px]">{p.name}</h1>
              {badges}
            </div>
            <p className="mt-[5px] text-[15px] text-[#d3cdb0]">{who}</p>
            <dl className="mb-[20px] mt-[14px]">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-[16px] border-t border-white/12 py-[8px] text-[15px]">
                  <dt className="shrink-0 text-[#d3cdb0]">{k}</dt>
                  <dd className={cn("min-w-0 text-right font-semibold [overflow-wrap:anywhere]", k === "Next" && care.needs[0] === "missed" && "text-[#ffb3ad]")}>{v}</dd>
                </div>
              ))}
            </dl>
            {main && <div className="mt-auto">{main}</div>}
          </PhotoStage>
        }
        bar={
          <section className="flex flex-wrap items-center gap-x-[28px] gap-y-[10px] rounded-[18px] bg-[linear-gradient(120deg,#103829,#164734)] px-[20px] py-[16px] text-[#fff3d5]">
            <div className="min-w-0 flex-[1_1_260px]">
              <div className="flex flex-wrap items-center gap-[10px]">
                <h1 className="text-[23px] font-bold leading-[1.2] tracking-[-0.03em] text-white [overflow-wrap:anywhere]">{p.name}</h1>
                {badges}
              </div>
              <p className="text-[14.5px] text-[#d3cdb0]">{who}</p>
            </div>
            <dl className="flex flex-wrap gap-x-[28px] gap-y-[8px]">
              {facts.filter(([k]) => ["Problem", "Grade", "Doctor", "Next"].includes(k)).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[14px] text-[#d3cdb0]">{k}</dt>
                  <dd className="text-[14.5px] font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        }
      />
      <RecordTabs patientId={p.id} />
      {children}
    </>
  );
}
