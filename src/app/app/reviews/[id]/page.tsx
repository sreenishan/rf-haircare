import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { hmLabel } from "@/lib/slots";
import { Card, CardTitle, Columns, ScreenTitle } from "@/components/app-ui";
import { CallRoom } from "@/components/call/call-room";
import { fmtDate, isoDay } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Online review" };

export default async function AppReviewRoom({ params }: { params: Promise<{ id: string }> }) {
  const { patient: p } = await requirePatient();
  const id = Number((await params).id);
  const s = await db();
  const r = s.reviews.find((x) => x.id === id && x.patientId === p.id && x.mode === "online");
  if (!r) notFound();
  const doctor = s.users.find((u) => u.id === p.doctorId);
  return (
    <>
      <ScreenTitle back={{ href: "/app/reviews", label: "Reviews" }} title={r.label} subtitle={`${fmtDate(r.dueDate)}${r.slot ? `, ${hmLabel(r.slot)}` : ""}${doctor ? `, with ${doctor.name}` : ""}`} />
      <Columns>
      <CallRoom room={`r${r.id}`} side="patient" other={doctor?.name ?? "your doctor"} canJoin={r.status === "scheduled" && r.dueDate === isoDay()} closedText={r.status === "scheduled" ? `You can join on ${fmtDate(r.dueDate)}.` : "This review is finished."} />
      <Card>
        <CardTitle>Before you join</CardTitle>
        <ul className="list-disc space-y-[6px] pl-[18px] text-[15px] leading-[1.45] text-ink-2">
          <li>Sit in good light, with your hair dry and combed as usual.</li>
          <li>Keep your patient number ready: {p.uhid}. The doctor asks for it first.</li>
          <li>Send this month&rsquo;s photos first, if they are due.</li>
        </ul>
      </Card>
      </Columns>
    </>
  );
}
