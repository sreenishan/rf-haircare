import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/access";
import { db } from "@/lib/store";
import { readPhoto } from "@/lib/photo-storage";

/**
 * Patient photos are never public files. Every request is checked: clinic
 * roles see the clinic's patients; a patient sees their own home photos and
 * the clinic photos their doctor has released to them.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const id = Number((await params).id);
  const s = await db();
  const photo = s.photos.find((p) => p.id === id);
  if (!photo) return new Response("Not found", { status: 404 });
  const patient = s.patients.find((p) => p.id === photo.patientId);
  if (!patient || patient.status === "erased") return new Response("Not found", { status: 404 });

  if (user.role !== "patient" && !can(user, "records")) return new Response("Forbidden", { status: 403 });
  if (user.role === "patient") {
    const own = user.patientId === photo.patientId;
    const released = s.releases.some(
      (r) => r.patientId === photo.patientId && (r.beforePhotoId === id || r.afterPhotoId === id)
    );
    if (!own || (photo.source !== "home" && !released)) return new Response("Forbidden", { status: 403 });
  }

  const headers = { "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" };
  if (!/^[\w.-]+\.jpg$/.test(photo.file)) return new Response("Not found", { status: 404 });
  const data = await readPhoto(photo.file);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { ...headers, "Content-Type": "image/jpeg" } });
}
