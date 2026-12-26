import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { submitPatientIntake } from "@/app/actions/app";
import { Card, ScreenTitle } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { IntakeFields } from "@/components/intake-form";
import { ErrorBanner } from "@/components/form-bits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hair questionnaire" };

export default async function AppQuestionnaire({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const latest = (await db()).intakes.filter((i) => i.patientId === p.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return (
    <>
      <ScreenTitle title="Hair questionnaire" subtitle="Your answers go to your doctor before the visit, so the consultation can focus on you." />
      <ErrorBanner message={error} />
      <Card>
        <form action={submitPatientIntake}>
          <IntakeFields initial={latest?.answers} sex={p.sex} patientVoice />
          <Button type="submit" size="lg" className="mt-[24px] w-full">Send to my doctor</Button>
        </form>
      </Card>
    </>
  );
}
