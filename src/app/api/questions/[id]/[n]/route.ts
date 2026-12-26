import { getCurrentUser } from "@/lib/auth";
import { readPhoto } from "@/lib/photo-storage";
import { worksAt } from "@/lib/clinics";
import { q } from "@/lib/pg";

/** A photo sent with a question: only for the patient who sent it, and for doctors. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const { id, n } = await params;
  if (!/^\d{1,9}$/.test(id) || !/^[0-3]$/.test(n)) return new Response("Not found", { status: 404 });
  const [row] = await q<{ patient_id: number; clinic_id: number; photos: string[]; status: string }>(
    "SELECT x.patient_id, p.clinic_id, x.photos, p.status FROM patient_questions x JOIN patients p ON p.id = x.patient_id WHERE x.id = $1",
    [Number(id)]
  );
  const file = row?.photos[Number(n)];
  if (!file || row.status === "erased") return new Response("Not found", { status: 404 });
  if (!(user.role === "doctor" && worksAt(user, row.clinic_id)) && !(user.role === "patient" && user.patientId === row.patient_id)) return new Response("Forbidden", { status: 403 });
  const data = await readPhoto(file);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
