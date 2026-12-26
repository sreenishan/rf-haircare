import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { Card, ScreenTitle } from "@/components/app-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "What to expect" };

export default async function AppExpect() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const doctor = s.users.find((u) => u.id === p.doctorId);
  return (
    <>
      <ScreenTitle title="What to expect" subtitle={`Notes approved by your clinic's doctors, including ${doctor?.name}.`} />
      <div className="space-y-[10px]">
        {s.templates.expectNotes.length === 0 && (
          <Card><p className="text-[13.5px] text-ink-2">Your clinic hasn&rsquo;t added notes yet. Ask your doctor at your next visit.</p></Card>
        )}
        {s.templates.expectNotes.map((n) => (
          <Card key={n.title}>
            <h2 className="text-[15px] font-semibold">{n.title}</h2>
            <p className="mt-[4px] text-[13.5px] leading-[21px] text-ink-2">{n.body}</p>
          </Card>
        ))}
      </div>
      <p className="mt-[14px] text-[12.5px] text-ink-3">Worried about something? {s.settings.clinicPhone ? `Call the clinic on ${s.settings.clinicPhone}.` : "Call the clinic."}</p>
    </>
  );
}
