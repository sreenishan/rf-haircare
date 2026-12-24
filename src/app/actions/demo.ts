"use server";

import { revalidatePath } from "next/cache";
import { q } from "@/lib/pg";
import { audit, tx } from "@/lib/store";
import { authorize } from "@/lib/auth";
import { CAN } from "@/lib/access";
import { cleanMobile, normEmail, validEmail, validMobile } from "@/lib/codes";
import { emailProvider, sendEmail } from "@/lib/email";
import { flash } from "@/lib/flash";
import { num, str } from "@/lib/utils";

export type DemoField = "name" | "clinic" | "mobile" | "email" | "city" | "message";
export type DemoState = {
  sent?: boolean;
  problem?: string;
  errors?: Partial<Record<DemoField, string>>;
  values?: Record<DemoField, string>;
};

const PER_MOBILE_DAY = 3;
const TOTAL_HOUR = 60;

/** Public: the "Request a demo" form on the landing page. */
export async function requestDemo(_prev: DemoState, fd: FormData): Promise<DemoState> {
  // Hidden from people; only bots fill it in.
  if (str(fd, "website")) return { sent: true };

  const values = {
    name: str(fd, "name"),
    clinic: str(fd, "clinic"),
    mobile: str(fd, "mobile"),
    email: str(fd, "email"),
    city: str(fd, "city"),
    message: str(fd, "message"),
  };
  const mobile = cleanMobile(values.mobile);
  const email = normEmail(values.email);
  const errors: DemoState["errors"] = {};
  if (values.name.length < 2 || values.name.length > 80) errors.name = "Enter your full name.";
  if (values.clinic.length < 2 || values.clinic.length > 120) errors.clinic = "Enter your clinic's name.";
  if (!validMobile(mobile)) errors.mobile = "Enter a 10-digit mobile number.";
  if (email && !validEmail(email)) errors.email = "Enter a valid email address, or leave it empty.";
  if (values.city.length > 80) errors.city = "Use 80 characters or fewer.";
  if (values.message.length > 1000) errors.message = "Use 1,000 characters or fewer.";
  if (Object.keys(errors).length) return { errors, values };

  try {
    const [n] = await q<{ mine: number; total: number }>(
      `SELECT count(*) FILTER (WHERE mobile = $1)::int AS mine,
              count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS total
         FROM demo_requests WHERE created_at > now() - interval '1 day'`,
      [mobile]
    );
    if (n.mine >= PER_MOBILE_DAY) return { problem: "We already have your request, and will call you on this number.", values };
    if (n.total >= TOTAL_HOUR) return { problem: "We're getting a lot of requests right now. Please try again in an hour.", values };
    await q("INSERT INTO demo_requests (name, clinic, mobile, email, city, message) VALUES ($1, $2, $3, $4, $5, $6)", [
      values.name, values.clinic, mobile, email || null, values.city, values.message,
    ]);
  } catch (e) {
    console.error("[demo] could not save the request", e instanceof Error ? e.message : e);
    return { problem: "We couldn't save your request. Please try again in a few minutes.", values };
  }

  // The request is saved; a failed notice must not fail the form.
  try {
    if (emailProvider()) {
      const owners = await q<{ email: string }>("SELECT email FROM users WHERE role = 'owner' AND active AND email IS NOT NULL");
      const url = `${(process.env.APP_URL ?? "").replace(/\/$/, "")}/demo-requests`;
      await Promise.all(owners.map((o) => sendEmail(o.email, "New demo request", `Someone has asked for a demo on the website.\n\nSee their details: ${url}\n\nRF Health · Hair & Scalp`)));
    }
  } catch (e) {
    console.error("[demo] could not send the notice", e instanceof Error ? e.message : e);
  }
  return { sent: true };
}

/** Owner: tick a request off, or put it back. */
export async function setDemoContacted(fd: FormData) {
  const me = await authorize(CAN.demoRequests);
  const id = num(fd, "requestId");
  const done = str(fd, "done") === "1";
  const [row] = await q<{ id: string }>(
    "UPDATE demo_requests SET contacted_at = CASE WHEN $2 THEN now() END, contacted_by = CASE WHEN $2 THEN $3::int END WHERE id = $1 RETURNING id",
    [id, done, me.id]
  );
  if (row) {
    await tx((s) => audit(s, { by: me.name, action: done ? "Demo request contacted" : "Demo request reopened", detail: `Request ${id}` }));
    await flash(done ? "Marked as contacted." : "Moved back to new requests.");
  }
  revalidatePath("/demo-requests");
}
