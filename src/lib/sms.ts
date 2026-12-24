import "server-only";

/**
 * Sends patient sign-in codes by SMS.
 *
 *   SMS_PROVIDER=msg91    MSG91 OTP API. Needs MSG91_AUTH_KEY and
 *                         MSG91_TEMPLATE_ID (a DLT-approved OTP template).
 *   SMS_PROVIDER=console  Prints the code in the server log. For testing on
 *                         a single machine only, never for real patients.
 *   (unset)               SMS sign-in is off. Patients sign in with the QR
 *                         code the clinic shows them.
 */
export type SmsProvider = "msg91" | "console" | null;

// In console mode, the last OTP is stored here so the UI can display it.
let _lastDevOtp: string | null = null;
export function getLastDevSmsCode(): string | null { return _lastDevOtp; }

export function smsProvider(): SmsProvider {
  const p = (process.env.SMS_PROVIDER ?? "").trim().toLowerCase();
  if (p === "msg91" && process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID) return "msg91";
  if (p === "console") return "console";
  return null;
}

export async function sendOtp(phone: string, code: string): Promise<boolean> {
  const provider = smsProvider();
  if (provider === "console") {
    _lastDevOtp = code;
    console.warn(`[sms:console] sign-in code for ******${phone.slice(-4)}: ${code}`);
    return true;
  }
  if (provider === "msg91") {
    try {
      const url = new URL("https://control.msg91.com/api/v5/otp");
      url.searchParams.set("template_id", process.env.MSG91_TEMPLATE_ID!);
      url.searchParams.set("mobile", `91${phone}`);
      url.searchParams.set("otp", code);
      const res = await fetch(url, {
        method: "POST",
        headers: { authkey: process.env.MSG91_AUTH_KEY!, "Content-Type": "application/json" },
        body: "{}",
        signal: AbortSignal.timeout(10_000),
      });
      const body = (await res.json().catch(() => ({}))) as { type?: string };
      return res.ok && body.type !== "error";
    } catch (e) {
      console.error("[sms:msg91] send failed", e instanceof Error ? e.message : e);
      return false;
    }
  }
  return false;
}
