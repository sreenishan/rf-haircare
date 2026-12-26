import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { worksAt } from "@/lib/clinics";
import { can } from "@/lib/access";
import { weekOfCare } from "@/lib/hair";
import { careState, NEED_LABEL, NEEDS, PROBLEM, progressPair, type Need } from "@/lib/patient-care";
import { VIEW_LABEL } from "@/lib/constants";
import { alignStyle } from "@/components/photo-frame";
import { HeadMap } from "@/components/patients/head-map";
import { PatientSearch } from "@/components/patients/patient-search";
import { softPrimary, softQuiet } from "@/components/ui/soft";
import { cn } from "@/lib/utils";
import type { Photo } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hair patients" };

const SHOWN = 24;
const TAG: Record<Need, string> = { today: "bg-[#f4e6c4] text-[#123b2b]", missed: "bg-[#fde8e7] text-[#a11d1d]", photos: "bg-[#fdf0d8] text-[#7d4205]", app: "bg-[#fdf0d8] text-[#7d4205]" };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; doctor?: string; need?: string; all?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = ["active", "completed", "discontinued", "all"].includes(sp.status ?? "") ? sp.status! : "active";
  const doctor = sp.doctor ?? "";
  const need = NEEDS.find((n) => n === sp.need);
  const s = await db();
  const doctors = s.users.filter((u) => u.role === "doctor" && (s.clinics.some((c) => worksAt(u, c.id)) || s.patients.some((p) => p.doctorId === u.id))).map((d) => ({ id: d.id, name: d.name }));
  const query = q.toLowerCase();

  const found = s.patients
    .filter((p) => p.status !== "erased" && (status === "all" || p.status === status) && (!doctor || p.doctorId === Number(doctor)))
    .filter((p) => !query || p.name.toLowerCase().includes(query) || p.uhid.toLowerCase().includes(query) || p.phone.includes(query))
    .map((p) => ({ p, ...careState(s, p) }));
  const rank = (needs: Need[]) => (needs.length ? NEEDS.indexOf(needs[0]) : NEEDS.length);
  const rows = found
    .filter((r) => !need || r.needs.includes(need))
    .sort((a, b) => rank(a.needs) - rank(b.needs) || b.p.enrolledAt.localeCompare(a.p.enrolledAt));
  const shown = sp.all ? rows : rows.slice(0, SHOWN);

  const link = (change: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    Object.entries({ q, status: status === "active" ? "" : status, doctor, need, ...change }).forEach(([k, v]) => v && u.set(k, v));
    return u.size ? `/patients?${u}` : "/patients";
  };
  const canEnrol = can(user, "enrol");
  const anyone = s.patients.some((p) => p.status !== "erased");
  const waiting = found.filter((r) => r.needs.length).length;
  const doctorName = (id: number) => doctors.find((d) => d.id === id)?.name;

  return (
    <div className="space-y-[18px]">
      <header className="card-in flex flex-wrap items-center justify-between gap-[16px]">
        <div>
          <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.04em] sm:text-[34px]">Hair patients</h1>
          <p className="mt-[7px] text-[16px] text-[#2f5242]">
            {found.length} {found.length === 1 ? "person" : "people"}
            {status === "active" ? " in treatment" : ""}
            {waiting > 0 && `. ${waiting} ${waiting === 1 ? "needs" : "need"} attention`}
          </p>
        </div>
        {canEnrol && (
          <div className="flex flex-wrap gap-[10px] max-sm:w-full max-sm:[&>*]:flex-1">
            <Link href="/patients/referrals" className={cn(softQuiet, "bg-[#fff]")}>Skin referrals</Link>
            <Link href="/patients/new" className={softPrimary}><Plus className="size-[18px]" aria-hidden /> Add a patient</Link>
          </div>
        )}
      </header>

      <div className="space-y-[10px]">
        <PatientSearch q={q} status={status} doctor={doctor} need={need ?? ""} doctors={doctors} />
        <nav aria-label="What they need" className="-mx-[16px] flex gap-[7px] overflow-x-auto px-[16px] pb-[2px] sm:mx-0 sm:flex-wrap sm:px-0">
          {[undefined, ...NEEDS].map((n) => (
            <Link
              key={n ?? "all"}
              href={link({ need: n })}
              scroll={false}
              aria-current={n === need ? "true" : undefined}
              className={cn(
                "inline-flex h-[42px] shrink-0 items-center gap-[7px] rounded-[11px] border px-[13px] text-[14.5px] font-semibold",
                n === need ? "border-accent bg-accent text-white" : "border-[#eddfbc] bg-[#fff] hover:bg-[#f9ebca]"
              )}
            >
              {n ? NEED_LABEL[n] : "All"} <span className="font-medium opacity-80">{n ? found.filter((r) => r.needs.includes(n)).length : found.length}</span>
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <section className="card-in flex flex-col items-center gap-[8px] rounded-[18px] border border-[#eddfbc] bg-[#fff] px-[20px] py-[48px] text-center">
          <HeadMap pattern="female" className="mb-[8px] size-[92px]" />
          <h2 className="text-[20px] font-bold tracking-[-0.02em]">{anyone ? "No patient found" : "No patients yet"}</h2>
          <p className="max-w-[420px] text-[15px] text-[#2f5242]">{anyone ? "Try another name or number, or show everyone in treatment." : "Your first patient shows here as soon as you add them."}</p>
          {anyone ? (
            <Link href="/patients" className={cn(softQuiet, "mt-[10px]")}>Show everyone in treatment</Link>
          ) : (
            canEnrol && <Link href="/patients/new" className={cn(softPrimary, "mt-[10px]")}>Add a patient</Link>
          )}
        </section>
      ) : (
        <ul className="grid grid-cols-2 gap-[10px] sm:grid-cols-[repeat(auto-fill,minmax(255px,1fr))] sm:gap-[16px]">
          {shown.map(({ p, needs, line, newcomer }, i) => {
            const pair = progressPair(s, p);
            const only = pair ? undefined : s.photos.filter((x) => x.patientId === p.id).sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
            const more = needs.length - 1;
            return (
              <li key={p.id} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }} className="card-in min-w-0">
                <Link href={`/patients/${p.id}`} className="photo-card block h-full overflow-hidden rounded-[18px] border border-[#eddfbc] bg-[#fff] focus-visible:rounded-[18px]">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#f9ebca]">
                    {pair ? (
                      <>
                        <CardPhoto photo={pair.before} alt={`${VIEW_LABEL[pair.before.view]}, first photo`} />
                        <span className="photo-now absolute inset-0"><CardPhoto photo={pair.after} alt={`${VIEW_LABEL[pair.after.view]}, newest photo`} /></span>
                        <span className="photo-line absolute inset-y-0 w-[2px] bg-[#fff]" aria-hidden />
                      </>
                    ) : only ? (
                      <CardPhoto photo={only} alt={`${VIEW_LABEL[only.view]}, first photo`} />
                    ) : (
                      <span className="grid h-full place-items-center"><HeadMap pattern={p.pattern} className="h-[74%]" /></span>
                    )}
                    {(needs.length > 0 || p.status !== "active") && (
                      <span className={cn("absolute left-[7px] top-[7px] rounded-full px-[9px] py-[3px] text-[13px] font-semibold sm:left-[10px] sm:top-[10px]", needs.length ? TAG[need ?? needs[0]] : "bg-[#fff] text-[#2f5242]")}>
                        {needs.length ? NEED_LABEL[need ?? needs[0]] : p.status === "completed" ? "Completed" : "Stopped"}
                        {more > 0 && <span className="font-medium"> +{more}<span className="sr-only"> more</span></span>}
                      </span>
                    )}
                  </div>
                  <div className="px-[12px] pb-[13px] pt-[11px] sm:px-[16px] sm:pb-[16px] sm:pt-[13px]">
                    <h2 className="truncate text-[16.5px] font-bold tracking-[-0.01em]">{p.name}</h2>
                    <p className="text-[14px] leading-[20px] text-[#2f5242]">{newcomer ? "Not examined yet" : PROBLEM[p.pattern]}</p>
                    <p className="text-[14px] leading-[20px] text-[#2f5242]">
                      {p.status === "active" && !newcomer ? `Week ${weekOfCare(p)}` : `${p.age} years`}
                      {doctorName(p.doctorId) && <span className="max-sm:hidden">, {doctorName(p.doctorId)}</span>}
                    </p>
                    <p className={cn("mt-[5px] text-[14px] font-semibold leading-[20px]", needs.includes("missed") && !needs.includes("today") && "text-[#a11d1d]")}>{line}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {shown.length < rows.length && (
        <div className="text-center">
          <Link href={link({ all: "1" })} scroll={false} className={cn(softQuiet, "bg-[#fff]")}>Show all {rows.length} patients</Link>
        </div>
      )}
    </div>
  );
}

function CardPhoto({ photo, alt }: { photo: Photo; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/api/photos/${photo.id}`} alt={alt} loading="lazy" className="absolute inset-0 size-full object-cover" style={alignStyle(photo, true)} />;
}
