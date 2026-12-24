import { redirect } from "next/navigation";
import { EARLY_MINUTES } from "@/lib/call";
import { openVisit } from "@/lib/first-visit";
import { db } from "@/lib/store";
import { requirePatient } from "@/lib/auth";
import { CallTips } from "@/components/call/call-tips";
import { CallRoom } from "@/components/call/call-room";
import { Columns, ScreenTitle } from "@/components/app-ui";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Video call" };

export default async function AppVisitCall() {
  const { patient: p } = await requirePatient();
  const s = await db();
  const visit = openVisit(s, p.id);
  if (!visit || visit.mode !== "online" || visit.status === "requested") redirect("/app");
  const doctor = s.users.find((u) => u.id === visit.doctorId)?.name ?? "your doctor";
  const open = visit.status === "arrived" || new Date(visit.scheduledAt).getTime() - Date.now() <= EARLY_MINUTES * 60_000;
  return (
    <>
      <ScreenTitle back={{ href: "/app", label: "Home" }} title="Video call" subtitle={`${fmtDateTime(visit.scheduledAt)}, with ${doctor}`} />
      <Columns>
        <CallRoom room={`v${visit.id}`} side="patient" other={doctor} canJoin={open} closedText={`You can join ${EARLY_MINUTES} minutes before the time. Refresh this page then.`} />
        <CallTips uhid={p.uhid} />
      </Columns>
    </>
  );
}
