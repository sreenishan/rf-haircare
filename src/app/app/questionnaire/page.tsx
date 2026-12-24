import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { ScreenTitle } from "@/components/app-ui";
import { QuestionForm } from "@/components/question-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Questions about my hair" };

export default async function AppQuestionnaire() {
  const { patient: p } = await requirePatient();
  const latest = (await db()).intakes.filter((i) => i.patientId === p.id).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="Questions about my hair" subtitle="Your doctor reads your answers before the visit." />
      <QuestionForm initial={latest?.answers} sex={p.sex} />
    </>
  );
}
