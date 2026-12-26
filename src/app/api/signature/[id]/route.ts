import { canAccess } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { readPhoto } from "@/lib/photo-storage";
import { db } from "@/lib/store";

/** A doctor's signature: for the doctor, and for people who may print prescriptions. Never public. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in required", { status: 401 });
  const id = Number((await params).id);
  if (user.id !== id && !canAccess(user, "/print/prescription")) return new Response("Forbidden", { status: 403 });
  const file = (await db()).users.find((u) => u.id === id && u.role !== "patient")?.signatureFile;
  const data = file ? await readPhoto(file) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
