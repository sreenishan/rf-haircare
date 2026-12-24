import Link from "next/link";
import { db } from "@/lib/store";
import { requireUser } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { hasConsent } from "@/lib/hair";
import { VIEW_LABEL } from "@/lib/constants";
import { exportReport } from "@/app/actions/privacy";
import { Panel } from "@/components/ui/panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { PhotoFrame } from "@/components/photo-frame";
import { ErrorBanner, Notice } from "@/components/form-bits";
import type { PhotoView } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Export progress report" };

export default async function ExportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string; a?: string; b?: string; error?: string }> }) {
  const user = await requireUser();
  const id = Number((await params).id);
  const sp = await searchParams;
  const s = await db();
  const a = s.photos.find((p) => p.id === Number(sp.a) && p.patientId === id);
  const b = s.photos.find((p) => p.id === Number(sp.b) && p.patientId === id);
  const exportsOn = s.settings.exportsEnabled;
  const teaching = hasConsent(s, id, "teaching");
  const clinical = hasConsent(s, id, "clinical_record");

  return (
    <Panel title="Export progress report" actions={<Link href={`/patients/${id}/photos/compare?view=${sp.view ?? ""}&a=${sp.a ?? ""}&b=${sp.b ?? ""}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>Back to compare</Link>} className="max-w-[860px]">
      <ErrorBanner message={sp.error} />
      {!CAN.export.includes(user.role) ? (
        <Notice tone="warn">Only the doctor or the clinic owner can export a report.</Notice>
      ) : !a || !b ? (
        <Notice tone="warn">Choose two photos on the Compare screen first.</Notice>
      ) : (
        <form action={exportReport} className="space-y-[18px]">
          <input type="hidden" name="patientId" value={id} />
          <input type="hidden" name="view" value={sp.view as PhotoView} />
          <input type="hidden" name="a" value={a.id} />
          <input type="hidden" name="b" value={b.id} />
          <div className="grid gap-[12px] sm:grid-cols-2">
            <PhotoFrame photo={a} />
            <PhotoFrame photo={b} />
          </div>
          <p className="text-[13px] text-ink-2">{VIEW_LABEL[a.view]}: every export is checked against the patient&rsquo;s consent and logged.</p>
          <fieldset className="space-y-[8px]">
            <legend className="mb-[6px] text-[12.5px] font-medium text-ink-2">Why is this report leaving the record?</legend>
            <Option value="own_copy" label="Patient's own copy" help={clinical ? "Allowed: clinical-record consent on file." : "Blocked: clinical-record consent withdrawn."} disabled={!clinical} defaultChecked />
            <Option value="referral" label="Referral to another doctor" help={exportsOn ? "Allowed by clinic policy." : "Off: exports are disabled in Clinic Settings."} disabled={!exportsOn || !clinical} />
            <Option value="teaching" label="Teaching (de-identified)" help={!exportsOn ? "Off: exports are disabled in Clinic Settings." : teaching ? "Teaching consent on file." : "Blocked: no teaching consent."} disabled={!exportsOn || !teaching} />
          </fieldset>
          <Notice tone="warn">
            Not for advertising. Under the NMC guidelines on ethical advertising, patient photos cannot be used in publicity, and consent alone does not make a before-and-after acceptable.
          </Notice>
          <div className="flex justify-end">
            <Button type="submit">Log export and open report</Button>
          </div>
        </form>
      )}
    </Panel>
  );
}

function Option({ value, label, help, disabled, defaultChecked }: { value: string; label: string; help: string; disabled?: boolean; defaultChecked?: boolean }) {
  return (
    <label className={disabled ? "flex items-start gap-[10px] rounded-[10px] border border-line bg-surface-3 px-[14px] py-[10px] opacity-70" : "flex cursor-pointer items-start gap-[10px] rounded-[10px] border border-line px-[14px] py-[10px] has-[:checked]:border-accent has-[:checked]:bg-accent-soft"}>
      <input type="radio" name="purpose" value={value} disabled={disabled} defaultChecked={defaultChecked && !disabled} required className="mt-[3px] accent-[#164734]" />
      <span>
        <span className="block text-[13.5px] font-medium text-ink">{label}</span>
        <span className="block text-[12.5px] text-ink-3">{help}</span>
      </span>
    </label>
  );
}
