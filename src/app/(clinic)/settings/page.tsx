import { db } from "@/lib/store";
import { saveSettings } from "@/app/actions/settings";
import { DaysPicker } from "@/components/settings/days-picker";
import { SendForm } from "@/components/ui/side-panel";
import { Card, CardHead, SoftField, SoftPage, softPrimary } from "@/components/ui/soft";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clinic settings" };

const muted = "text-[15px] text-[#48605b]";

export default async function SettingsPage() {
  const st = (await db()).settings;
  return (
    <SoftPage title="Clinic settings" text="Your details, photo reminders and exports." actions={<button type="submit" form="settings" className={cn(softPrimary, "max-sm:hidden")}>Save changes</button>}>
      <SendForm id="settings" action={saveSettings} submit="Save changes" className="gap-[18px]" buttonClass="sm:hidden">
        <div className="grid items-start gap-[18px] xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <Card>
            <CardHead title="Clinic details" />
            <div className="grid gap-[16px] px-[20px] pb-[22px]">
              <p className={muted}>Printed on invoices, prescriptions and reports.</p>
              <SoftField label="Clinic name" name="clinicName" defaultValue={st.clinicName} required minLength={3} maxLength={80} />
              <SoftField label="Phone" name="clinicPhone" type="tel" defaultValue={st.clinicPhone} maxLength={30} />
              <SoftField label="Address" name="clinicAddress" defaultValue={st.clinicAddress} maxLength={160} />
            </div>
          </Card>
          <div className="grid min-w-0 gap-[18px]">
            <Card delay={60}>
              <CardHead title="Home photos" />
              <div className="grid gap-[14px] px-[20px] pb-[22px]">
                <p className={muted}>How often the patient app asks for new home photos.</p>
                <DaysPicker value={st.homePhotoIntervalDays} />
              </div>
            </Card>
            <Card delay={120}>
              <CardHead title="Exports" />
              <label className="flex cursor-pointer items-center justify-between gap-[18px] px-[20px] pb-[22px]">
                <span>
                  <b className="block text-[15px] font-semibold">Let doctors export reports</b>
                  <span className="mt-[3px] block text-[14px] text-[#48605b]">For another doctor, or for teaching when the patient agreed. Every export is written down. Patients can always get their own copy.</span>
                </span>
                <input type="checkbox" role="switch" name="exportsEnabled" defaultChecked={st.exportsEnabled} className="soft-switch" />
              </label>
            </Card>
          </div>
        </div>
      </SendForm>
    </SoftPage>
  );
}
