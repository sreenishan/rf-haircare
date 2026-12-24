import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { CONSENT_HELP, CONSENT_LABEL } from "@/lib/constants";
import { requestErasure, setPatientConsent } from "@/app/actions/app";
import { Card, CardTitle, Columns, ScreenTitle, Stack } from "@/components/app-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { ErrorBanner } from "@/components/form-bits";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import type { ConsentPurpose } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My privacy" };

export default async function AppPrivacy({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const s = await db();
  const active = (purpose: ConsentPurpose) => s.consents.find((c) => c.patientId === p.id && c.purpose === purpose && !c.revokedAt);
  const request = s.erasureRequests.filter((r) => r.patientId === p.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0];

  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="My privacy" subtitle="You decide how your photos are used, and you can change it at any time." />
      <ErrorBanner message={error} />
      <Columns>
      <Stack>
        {(["clinical_record", "teaching", "research"] as ConsentPurpose[]).map((purpose) => {
          const c = active(purpose);
          return (
            <Card key={purpose}>
              <div className="flex items-center justify-between gap-[8px]">
                <p className="text-[16.5px] font-semibold">{CONSENT_LABEL[purpose]}</p>
                {c ? <Badge tone="ok" dot>On</Badge> : <Badge dot>Off</Badge>}
              </div>
              <p className="mt-[4px] text-[15px] leading-[1.5] text-ink-2">{CONSENT_HELP[purpose]}</p>
              {c && <p className="mt-[4px] text-[12px] text-ink-3">Since {fmtDate(c.grantedAt)}</p>}
              <form action={setPatientConsent} className="mt-[10px]">
                <input type="hidden" name="purpose" value={purpose} />
                <input type="hidden" name="give" value={c ? "0" : "1"} />
                {c ? (
                  <Button type="submit" variant="secondary" size="sm">{purpose === "clinical_record" ? "Withdraw (stops new photos)" : "Withdraw"}</Button>
                ) : purpose === "clinical_record" ? (
                  <p className="text-[12.5px] text-ink-3">Given at the clinic, or with your first question or video booking here.</p>
                ) : (
                  <Button type="submit" size="sm">Allow</Button>
                )}
              </form>
            </Card>
          );
        })}
      </Stack>

      <Stack>
      <Card>
        <CardTitle>Your photos are never used in advertising</CardTitle>
        <p className="text-[15px] leading-[1.5] text-ink-2">
          Your clinic can&rsquo;t share your photos on social media or use them in publicity. Any copy that leaves your record is logged, and you can ask the clinic which ones were made.
        </p>
      </Card>

      <Card>
        <CardTitle>Delete my data</CardTitle>
        {request?.status === "pending" ? (
          <p className="text-[13.5px]">Your request of {fmtDateTime(request.requestedAt)} is with the clinic. You&rsquo;ll get an answer within 30 days.</p>
        ) : (
          <form action={requestErasure} className="space-y-[10px]">
            {request && <p className="text-[12.5px] text-ink-3">Earlier request: {request.status}{request.note ? ` – ${request.note}` : ""}</p>}
            <p className="text-[15px] leading-[1.5] text-ink-2">
              Ask the clinic to erase your app data and photos. Some treatment records must by law be kept for a period; the clinic will tell you what it keeps and why.
            </p>
            <Textarea name="reason" maxLength={500} placeholder="Reason (optional)" aria-label="Reason" />
            <label className="flex items-start gap-[8px] text-[13px]"><input type="checkbox" name="understand" required className="mt-[3px] size-[18px] shrink-0 accent-[#164734]" /> I understand erased photos can&rsquo;t be recovered and my doctor won&rsquo;t be able to compare progress.</label>
            <Button type="submit" variant="danger" className="w-full">Ask the clinic to delete my data</Button>
          </form>
        )}
      </Card>
      </Stack>
      </Columns>
    </>
  );
}
