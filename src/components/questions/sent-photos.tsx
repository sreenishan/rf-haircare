import { TOPIC } from "@/lib/questions";
import type { Store } from "@/lib/types";
import { fmtDateTime } from "@/lib/utils";
import { Card, CardHead } from "@/components/ui/soft";
import { PhotoGrid } from "./photo-grid";

/** The patient's newest questions with their photos, for the doctor to look at during a call. */
export function SentPhotos({ s, patientId, name }: { s: Store; patientId: number; name: string }) {
  const list = s.questions.filter((x) => x.patientId === patientId).slice(-3).reverse();
  if (!list.length) return null;
  return (
    <Card>
      <CardHead title="Sent by the patient" />
      <ul>
        {list.map((x) => (
          <li key={x.id} className="border-t border-[#eddfbc] px-[20px] py-[15px]">
            <p className="text-[15px] font-semibold">{TOPIC[x.topic]} <span className="font-normal text-[#2f5242]">{fmtDateTime(x.askedAt)}</span></p>
            <p className="mt-[3px] whitespace-pre-line text-[15px] leading-[1.5] [overflow-wrap:anywhere]">{x.body}</p>
            <PhotoGrid urls={x.photos.map((_, i) => `/api/questions/${x.id}/${i}`)} label={name} className="mt-[10px]" />
          </li>
        ))}
      </ul>
    </Card>
  );
}
