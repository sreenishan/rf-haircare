import { db } from "@/lib/store";
import { saveSettings } from "@/app/actions/settings";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, FieldGrid, FormSection, Input } from "@/components/ui/field";
import { ErrorBanner } from "@/components/form-bits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Clinic settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const st = (await db()).settings;
  return (
    <>
      <PageHeader title="Clinic settings" subtitle="Clinic details on printed documents, export policy and the patient app's photo rhythm." />
      <ErrorBanner message={error} />
      <div className="grid max-w-[960px] gap-[20px]">
        <Panel>
          <form action={saveSettings}>
            <FormSection title="Clinic">
              <FieldGrid>
                <Field label="Clinic name" required span={6}><Input name="clinicName" defaultValue={st.clinicName} required /></Field>
                <Field label="Phone" span={6}><Input name="clinicPhone" defaultValue={st.clinicPhone} /></Field>
                <Field label="Address" span={12}><Input name="clinicAddress" defaultValue={st.clinicAddress} /></Field>
              </FieldGrid>
            </FormSection>
            <FormSection title="Photos and exports">
              <FieldGrid>
                <Field label="Home photo reminder, every (days)" span={6} hint="The app asks for the standard home views this often.">
                  <Input name="homePhotoIntervalDays" type="number" min={7} max={90} defaultValue={st.homePhotoIntervalDays} />
                </Field>
              </FieldGrid>
              <label className="mt-[16px] flex items-start gap-[10px] rounded-[10px] border border-line px-[14px] py-[12px]">
                <input type="checkbox" name="exportsEnabled" defaultChecked={st.exportsEnabled} className="mt-[3px] h-[15px] w-[15px] accent-[#0f766e]" />
                <span>
                  <span className="block text-[13.5px] font-medium">Allow exports beyond the patient&rsquo;s own copy</span>
                  <span className="block text-[12.5px] text-ink-3">Off by default. When on, doctors can export reports for referral, and for teaching where the patient has consented. Every export is logged. There is no sharing to social media.</span>
                </span>
              </label>
            </FormSection>
            <div className="mt-[24px] flex justify-end border-t border-line pt-[20px]"><Button type="submit">Save settings</Button></div>
          </form>
        </Panel>

      </div>
    </>
  );
}
