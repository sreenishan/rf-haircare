import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { Card, ScreenTitle } from "@/components/app-ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "What to expect" };

export default async function AppExpect() {
  await requirePatient();
  const s = await db();
  return (
    <>
      <ScreenTitle back={{ href: "/app/more", label: "More" }} title="What to expect" subtitle="Notes from the doctors at your clinic." />
      <div className="grid gap-[14px] lg:grid-cols-2 lg:gap-[18px]">
        {s.templates.expectNotes.length === 0 && (
          <Card><p className="text-[15.5px] text-ink-2">Your clinic hasn&rsquo;t added notes yet. Ask your doctor at your next visit.</p></Card>
        )}
        {s.templates.expectNotes.map((n) => (
          <Card key={n.title}>
            <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">{n.title}</h2>
            <p className="mt-[6px] text-[15.5px] leading-[1.55] text-ink-2">{n.body}</p>
          </Card>
        ))}
      </div>
      <p className="mt-[18px] text-[15px] text-ink-3">Worried about something? {s.settings.clinicPhone ? `Call the clinic on ${s.settings.clinicPhone}.` : "Call the clinic."}</p>
    </>
  );
}
