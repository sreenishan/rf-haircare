import { getCurrentUser } from "@/lib/auth";
import { whoIsWaiting } from "@/lib/call";

export const dynamic = "force-dynamic";

/** Asked every few seconds by open pages, so nobody waits alone in a call. */
export async function GET() {
  const user = await getCurrentUser();
  return Response.json(user ? await whoIsWaiting(user) : [], { headers: { "Cache-Control": "no-store" } });
}
