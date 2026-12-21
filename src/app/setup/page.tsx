import { redirect } from "next/navigation";
import { needsSetup } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** The old first-run page. The first sign-up now creates the clinic owner. */
export default async function SetupPage() {
  redirect((await needsSetup()) ? "/register" : "/login");
}
