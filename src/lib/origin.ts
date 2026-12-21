import "server-only";
import { networkInterfaces } from "node:os";
import { headers } from "next/headers";

/**
 * The address a patient's phone can open, for links in activation QR codes.
 *
 * "localhost" only works on this PC: on a phone it means the phone itself.
 * So, in order:
 *   1. APP_URL from .env, when it is a real address (a domain or LAN IP).
 *   2. The address staff opened the app with, when it is not localhost.
 *   3. This PC's own Wi-Fi / LAN address with the same port, looked up each
 *      time (so it follows the PC if its address changes).
 */
const LOCAL_HOST = /^(localhost|127(?:\.\d{1,3}){3}|\[?::1\]?|0\.0\.0\.0)$/i;
const VIRTUAL = /(vEthernet|VirtualBox|VMware|Hyper-V|WSL|Docker|vboxnet|Loopback|Bluetooth|tailscale|ZeroTier)/i;

function isPrivate(ip: string) {
  return /^192\.168\./.test(ip) || /^10\./.test(ip) || /^172\.(1[6-9]|2\d|3[01])\./.test(ip);
}

/** This PC's LAN IPv4 address, preferring real Wi-Fi/Ethernet adapters. */
export function lanAddress(): string | null {
  const found: { ip: string; rank: number }[] = [];
  for (const [name, addrs] of Object.entries(networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family !== "IPv4" || a.internal || !isPrivate(a.address)) continue;
      const rank = (VIRTUAL.test(name) ? 10 : 0) + (a.address.startsWith("192.168.") ? 0 : a.address.startsWith("10.") ? 1 : 2);
      found.push({ ip: a.address, rank });
    }
  }
  found.sort((x, y) => x.rank - y.rank);
  return found[0]?.ip ?? null;
}

export type PhoneOrigin = { origin: string; reachable: boolean; note: string };

export async function phoneOrigin(): Promise<PhoneOrigin> {
  const configured = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
  if (configured) {
    try {
      const u = new URL(configured);
      if (!LOCAL_HOST.test(u.hostname)) return { origin: u.origin, reachable: true, note: "From APP_URL." };
    } catch {}
  }
  const h = await headers();
  const proto = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const url = new URL(`${proto}://${host}`);
  if (!LOCAL_HOST.test(url.hostname)) return { origin: url.origin, reachable: true, note: "The address this page was opened with." };
  const ip = lanAddress();
  if (ip) {
    url.hostname = ip;
    return { origin: url.origin, reachable: true, note: "This PC's network address. The phone must be on the same Wi-Fi." };
  }
  return { origin: url.origin, reachable: false, note: "This PC has no network address, so a phone can't open this link. Connect the PC to the clinic Wi-Fi, or set APP_URL in .env." };
}
