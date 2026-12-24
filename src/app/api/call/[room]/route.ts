import { getCurrentUser } from "@/lib/auth";
import { hearSignals, iceServers, isOtherHere, markPresent, saySignal, sideIn } from "@/lib/call";

export const dynamic = "force-dynamic";

const KINDS = ["hello", "here", "offer", "answer", "ice", "bye"];
const PEER = /^[\w-]{8,40}$/;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

type Ctx = { params: Promise<{ room: string }> };

/** Messages for this browser since `after`. Asking also says "I am still here". */
export async function GET(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  const { room } = await params;
  const side = user && (await sideIn(room, user));
  if (!side) return json({ error: "closed" }, 403);
  const url = new URL(req.url);
  const peer = url.searchParams.get("peer") ?? "";
  const after = Number(url.searchParams.get("after"));
  if (!PEER.test(peer) || !Number.isInteger(after) || after < 0) return json({ error: "bad request" }, 400);
  await markPresent(room, side, peer);
  const [signals, here] = await Promise.all([hearSignals(room, side, peer, after), isOtherHere(room, side)]);
  return json({ signals, here });
}

export async function POST(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  const { room } = await params;
  const side = user && (await sideIn(room, user));
  if (!side) return json({ error: "closed" }, 403);
  const text = await req.text();
  if (text.length > 60_000) return json({ error: "too large" }, 413);
  let m: { peer?: unknown; to?: unknown; kind?: unknown; payload?: unknown };
  try {
    m = JSON.parse(text);
  } catch {
    return json({ error: "bad request" }, 400);
  }
  if (typeof m?.peer !== "string" || !PEER.test(m.peer) || typeof m.kind !== "string" || !KINDS.includes(m.kind) || (m.to != null && (typeof m.to !== "string" || !PEER.test(m.to)))) return json({ error: "bad request" }, 400);
  if (m.kind === "hello") await markPresent(room, side, m.peer);
  const id = await saySignal(room, side, m.peer, (m.to as string | undefined) ?? null, m.kind, m.payload);
  return json(m.kind === "hello" ? { id, ice: iceServers() } : { id });
}
