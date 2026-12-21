import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { Card, ScreenTitle } from "@/components/app-ui";
import { VideoPreview } from "@/components/video-preview";
import { fmtDate } from "@/lib/utils";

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
      <Link href="/app/reviews" className="mb-[8px] inline-block text-[13px] text-accent">← Reviews</Link>
      <ScreenTitle title={r.label} subtitle={`${fmtDate(r.dueDate)}${r.slot ? `, ${r.slot}` : ""} with ${doctor?.name}`} />
      <Card>
        <VideoPreview label="You" otherParty={`Waiting for ${doctor?.name}`} />
      </Card>
      <Card className="mt-[12px]">
        <p className="text-[14px] font-medium">Before you join</p>
        <ul className="mt-[6px] list-disc space-y-[3px] pl-[18px] text-[13px] text-ink-2">
          <li>Sit in good light, with your hair dry and combed as usual.</li>
          <li>Keep your clinic ID ({p.uhid}) handy: the doctor confirms who you are first.</li>
          <li>Take this month&rsquo;s photos beforehand if they are due.</li>
        </ul>
      </Card>
    </>
  );
}
