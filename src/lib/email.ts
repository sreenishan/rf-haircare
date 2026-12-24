import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends email: sign-in codes, password reset codes, registration checks and
 * notices to the clinic owner.
 *
 *   EMAIL_PROVIDER=smtp     Any SMTP server (Gmail/Google Workspace, Zoho,
 *                           Microsoft 365, Amazon SES...). Needs SMTP_HOST,
 *                           SMTP_PORT, SMTP_USER, SMTP_PASS and EMAIL_FROM.
 *                           SMTP_SECURE=1 for port 465 (TLS from the start);
 *                           port 587 upgrades with STARTTLS.
 *   EMAIL_PROVIDER=console  Prints the email in the server log. For testing
 *                           on a single machine only.
 *   (unset)                 Email is off: no email sign-in or reset, and
 *                           registrations are not email-verified.
 */
export type EmailProvider = "smtp" | "console" | null;

export function emailProvider(): EmailProvider {
  const p = (process.env.EMAIL_PROVIDER ?? "").trim().toLowerCase();
  if (p === "smtp" && process.env.SMTP_HOST && process.env.EMAIL_FROM) return "smtp";
  if (p === "console") return "console";
  return null;
}

// In console mode, the last code sent is stored here so the UI can display it.
let _lastDevCode: string | null = null;
export function getLastDevEmailCode(): string | null { return _lastDevCode; }

let transport: Transporter | null = null;

function smtp(): Transporter {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "1" || port === 465,
      requireTLS: port !== 465 && process.env.SMTP_SECURE !== "0",
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
      connectionTimeout: 20_000,
      greetingTimeout: 20_000,
      socketTimeout: 30_000,
    });
  }
  return transport;
}

function mask(email: string) {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}***@${domain}`;
}

export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const provider = emailProvider();
  if (provider === "console") {
    console.warn(`[email:console] to ${mask(to)} · ${subject}\n${text}`);
    return Promise.resolve(true);
  }
  if (provider === "smtp") {
    try {
      await smtp().sendMail({ from: process.env.EMAIL_FROM, to, subject, text });
      return true;
    } catch (e) {
      console.error("[email:smtp] send failed", e instanceof Error ? e.message : e);
      return false;
    }
  }
  return false;
}

const PURPOSE_TEXT = {
  signin: { subject: "Your Hair & Scalp sign-in code", line: "Use this code to sign in to RF Health Hair & Scalp" },
  reset: { subject: "Reset your Hair & Scalp password", line: "Use this code to set a new password for RF Health Hair & Scalp" },
  register: { subject: "Confirm your email for Hair & Scalp", line: "Use this code to confirm your email and create your account" },
} as const;

export function sendCode(to: string, purpose: keyof typeof PURPOSE_TEXT, code: string, minutes: number) {
  if (emailProvider() === "console") _lastDevCode = code;
  const t = PURPOSE_TEXT[purpose];
  return sendEmail(
    to,
    t.subject,
    `${t.line}:\n\n    ${code}\n\nThe code is valid for ${minutes} minutes. If you didn't ask for it, you can ignore this email; nobody can sign in without the code.\n\nRF Health · Hair & Scalp`
  );
}
