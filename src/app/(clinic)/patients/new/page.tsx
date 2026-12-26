import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { doctorsHere, worksAt } from "@/lib/clinics";
import { can } from "@/lib/access";
import { enrolPatient } from "@/app/actions/patients";
import { DuplicateCheck } from "@/components/patients/duplicate-check";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Field, FieldGrid, FormSection, Input, Select } from "@/components/ui/field";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { CONSENT_HELP } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add a patient" };

export default async function NewPatientPage({ searchParams }: { searchParams: Promise<{ referral?: string; appointment?: string; error?: string }> }) {
  const user = await requireUser();
  const { referral, appointment, error } = await searchParams;
  const s = await db();
  const ref = referral ? s.skinReferrals.find((r) => r.id === Number(referral) && r.status === "pending") : undefined;
  // Enrolling someone who came for a booked first visit: start from the booking.
  const appt = !ref && appointment ? s.appointments.find((a) => a.id === Number(appointment) && (a.status === "arrived" || a.status === "booked")) : undefined;
  const pre = ref ?? (appt ? { name: appt.name, age: appt.age, sex: appt.sex, phone: appt.phone, city: appt.city } : undefined);
  const doctors = doctorsHere(s, ref?.clinicId ?? appt?.clinicId);
  const allowed = can(user, "enrol");

  return (
    <>
      <PageHeader
        title="Add a patient"
        breadcrumb={<Link href="/patients" className="hover:text-accent">Hair patients</Link>}
        subtitle={ref ? `From the Skin module: ${ref.name}, ${ref.uhid}` : appt ? `From the first-visit booking: ${appt.name}` : "Start the hair service for a new or existing RF Health patient."}
      />
      <Panel className="max-w-[920px]">
        <ErrorBanner message={error} />
        {!allowed ? (
          <Notice tone="warn">Only doctors and clinic staff can enrol patients.</Notice>
        ) : doctors.length === 0 ? (
          <Notice tone="warn">No doctor has been added yet. Ask the clinic owner to add a doctor under Users before enrolling patients.</Notice>
        ) : (
          <form action={enrolPatient}>
            {ref && <input type="hidden" name="referralId" value={ref.id} />}
            {appt && <input type="hidden" name="appointmentId" value={appt.id} />}
            {appt && (
              <Notice tone="accent" className="mb-[20px]">
                Booked first visit{appt.concern ? <>: &ldquo;{appt.concern}&rdquo;</> : ""}. Details come from the booking; check them with the patient.
              </Notice>
            )}
            {ref && (
              <Notice tone="accent" className="mb-[20px]">
                Referred by {ref.referredBy}: &ldquo;{ref.concern}&rdquo;. Details come from the patient&rsquo;s existing RF Health record.
              </Notice>
            )}
            <FormSection title="Patient">
              <FieldGrid>
                <Field label="Full name" required span={6}>
                  <Input name="name" required defaultValue={pre?.name} autoComplete="off" />
                </Field>
                <Field label="Age" required span={2}>
                  <Input name="age" type="number" min={1} max={110} required defaultValue={pre?.age} />
                </Field>
                <Field label="Sex" required span={4}>
                  <Select name="sex" required defaultValue={pre?.sex ?? ""}>
                    <option value="" disabled>Choose</option>
                    <option value="M">Male</option>
                    <option value="F">Female</option>
                    <option value="O">Other</option>
                  </Select>
                </Field>
                <Field label="Mobile number" required span={4} hint="Used for app activation and reminders.">
                  <Input name="phone" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} required defaultValue={pre?.phone} />
                </Field>
                <Field label="City" span={4}>
                  <Input name="city" defaultValue={pre?.city} />
                </Field>
                <Field label="ABHA number" span={4} hint="Optional. Links hair records to ABHA as other modules do.">
                  <Input name="abha" placeholder="91-1234-5678-9012" pattern="\d{2}-\d{4}-\d{4}-\d{4}" />
                </Field>
              </FieldGrid>
              <DuplicateCheck />
            </FormSection>

            <FormSection title="Hair service">
              <FieldGrid>
                <Field label="Hair loss pattern" required span={4} hint="Sets the standard photo views and grading scale.">
                  <Select name="pattern" required defaultValue={pre?.sex ? (pre.sex === "F" ? "female" : "male") : ""}>
                    <option value="" disabled>Choose</option>
                    <option value="male">Male pattern (Norwood-Hamilton)</option>
                    <option value="female">Female pattern (Ludwig / Sinclair)</option>
                    <option value="patchy">Patchy, alopecia areata (SALT)</option>
                  </Select>
                </Field>
                {!ref && !appt && s.clinics.length > 1 && (
                  <Field label="Clinic" required span={4}>
                    <Select name="clinicId" required defaultValue="">
                      <option value="" disabled>Choose</option>
                      {s.clinics.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </Select>
                  </Field>
                )}
                <Field label="Treating doctor" required span={4}>
                  <Select name="doctorId" required defaultValue={appt?.doctorId && doctors.some((d) => d.id === appt.doctorId) ? String(appt.doctorId) : user.role === "doctor" ? String(user.id) : ""}>
                    <option value="" disabled>Choose</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}{!ref && !appt && s.clinics.length > 1 && ` (${s.clinics.filter((c) => worksAt(d, c.id)).map((c) => c.name).join(", ")})`}</option>
                    ))}
                  </Select>
                </Field>
                {!ref && (
                  <Field label="Came through" span={4}>
                    <Select name="source" defaultValue="walk_in">
                      <option value="walk_in">Walk-in</option>
                      <option value="app">Patient app</option>
                    </Select>
                  </Field>
                )}
              </FieldGrid>
            </FormSection>

            <FormSection title="Consent">
              <div className="space-y-[10px]">
                <label className="flex items-start gap-[10px] rounded-[10px] border border-line px-[14px] py-[12px]">
                  <input type="checkbox" name="consentClinical" required className="mt-[3px] h-[15px] w-[15px] accent-[#164734]" />
                  <span>
                    <span className="block text-[13.5px] font-medium text-ink">Clinical record (required)</span>
                    <span className="block text-[12.5px] text-ink-3">{CONSENT_HELP.clinical_record} Signed form on file.</span>
                  </span>
                </label>
                <label className="flex items-start gap-[10px] rounded-[10px] border border-line px-[14px] py-[12px]">
                  <input type="checkbox" name="consentTeaching" className="mt-[3px] h-[15px] w-[15px] accent-[#164734]" />
                  <span>
                    <span className="block text-[13.5px] font-medium text-ink">Teaching (optional)</span>
                    <span className="block text-[12.5px] text-ink-3">{CONSENT_HELP.teaching} The patient can withdraw it at any time.</span>
                  </span>
                </label>
              </div>
            </FormSection>

            <div className="mt-[28px] flex flex-wrap items-center justify-end gap-[8px] border-t border-line pt-[20px]">
              <Link href={ref ? "/patients/referrals" : appt ? `/appointments?date=${appt.scheduledAt.slice(0, 10)}` : "/patients"} className={buttonVariants({ variant: "ghost" })}>Cancel</Link>
              <Button type="submit">Add and book reviews</Button>
            </div>
          </form>
        )}
      </Panel>
    </>
  );
}
