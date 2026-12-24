import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { submitPatientIntake } from "@/app/actions/app";
import { Card, ScreenTitle } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { IntakeFields } from "@/components/intake-form";
import { ErrorBanner } from "@/components/form-bits";

export const dynamic = "force-dynamic";
export const metadata = { title: "Questions about my hair" };

export default async function AppQuestionnaire({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { patient: p } = await requirePatient();
  const { error } = await searchParams;
  const latest = (await db()).intakes.filter((i) => i.patientId === p.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="Questions about my hair" subtitle="Your doctor reads your answers before the visit." />
      <ErrorBanner message={error} />
      <Card className="max-w-[900px] sm:p-[26px]">
        <form action={submitPatientIntake}>
          <IntakeFields initial={latest?.answers} sex={p.sex} patientVoice />
          <Button type="submit" size="lg" className="mt-[24px] h-[50px] w-full text-[16px]">Send to my doctor</Button>
        </form>
      </Card>
    </>
  );
}
