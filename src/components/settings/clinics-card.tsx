import { Building2, ChevronRight, Plus } from "lucide-react";
import { addClinic, removeClinic, saveClinic } from "@/app/actions/clinics";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { Card, CardHead, SoftField, softQuiet } from "@/components/ui/soft";
import type { Clinic } from "@/lib/types";

export type ClinicRow = Clinic & { patients: number; people: number };

/** Every clinic with its printed details. The owner adds more. */
export function ClinicsCard({ clinics, owner }: { clinics: ClinicRow[]; owner: boolean }) {
  return (
    <Card>
      <CardHead title={clinics.length > 1 ? "Your clinics" : "Your clinic"} />
      <p className="px-[20px] pb-[14px] text-[15px] text-[#2f5242]">Name, address and phone are printed on invoices, prescriptions and reports.</p>
      <ul>
        {clinics.map((c) => (
          <li key={c.id} className="border-t border-[#eddfbc]">
            <SidePanel
              title={c.name}
              note={`Patient numbers here start with ${c.code}/.`}
              className="flex w-full items-center gap-[14px] px-[20px] py-[15px] text-left hover:bg-[#fff2d5]"
              button={
                <>
                  <span aria-hidden className="flex size-[42px] shrink-0 items-center justify-center rounded-[12px] bg-[#f9ebca] text-[#123b2b]"><Building2 className="size-[20px]" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold [overflow-wrap:anywhere]">{c.name}</span>
                    <span className="block text-[14px] text-[#2f5242] [overflow-wrap:anywhere]">{[c.address, c.phone].filter(Boolean).join(", ") || "No address or phone yet"}</span>
                    <span className="block text-[14px] text-[#2f5242]">{c.patients} {c.patients === 1 ? "patient" : "patients"}, {c.people} {c.people === 1 ? "person" : "people"} in the team</span>
                  </span>
                  <ChevronRight className="size-[20px] shrink-0 text-[#2f5242]" aria-hidden />
                </>
              }
            >
              <SendForm action={saveClinic} hidden={{ clinicId: c.id }} submit="Save clinic">
                <SoftField label="Clinic name" name="name" defaultValue={c.name} required minLength={3} maxLength={80} />
                <SoftField label="Phone" name="phone" type="tel" defaultValue={c.phone} maxLength={30} />
                <SoftField label="Address" name="address" defaultValue={c.address} maxLength={160} />
              </SendForm>
              {owner && c.id !== 1 && c.patients === 0 && (
                <div className="mt-[24px] border-t border-[#eddfbc] pt-[20px]">
                  <p className="mb-[14px]">Added by mistake? A clinic without patients and people can be removed.</p>
                  <SendForm action={removeClinic} hidden={{ clinicId: c.id }} submit="Remove this clinic" tone="danger" />
                </div>
              )}
            </SidePanel>
          </li>
        ))}
      </ul>
      {owner && (
        <div className="border-t border-[#eddfbc] px-[20px] py-[16px]">
          <SidePanel title="Add a clinic" note="It gets its own patients, bookings, team and sign-up code." className={softQuiet} button={<><Plus className="size-[18px]" aria-hidden /> Add a clinic</>}>
            <SendForm action={addClinic} submit="Add clinic">
              <SoftField label="Clinic name" name="name" required minLength={3} maxLength={80} autoComplete="off" />
              <SoftField label="Short code" name="code" required minLength={2} maxLength={5} pattern="[A-Za-z]{2,5}" title="2 to 5 letters" autoComplete="off" hint="2 to 5 letters, such as VEL. Patient numbers start with it, so it can't be changed later." />
              <SoftField label="Phone" name="phone" type="tel" maxLength={30} autoComplete="off" />
              <SoftField label="Address" name="address" maxLength={160} autoComplete="off" />
            </SendForm>
          </SidePanel>
        </div>
      )}
    </Card>
  );
}
