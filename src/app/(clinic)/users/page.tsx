import { ChevronRight, Plus } from "lucide-react";
import { db } from "@/lib/store";
import { q } from "@/lib/pg";
import { requireUser } from "@/lib/auth";
import { changeClinicCode, createUser, reassignPatients, resetUserPassword, setUserActive, updateUser } from "@/app/actions/users";
import { SendForm, SidePanel } from "@/components/ui/side-panel";
import { Card, CardHead, Initials, SoftField, SoftPage, softInput, softPrimary, softQuiet } from "@/components/ui/soft";
import { CopyCode } from "@/components/settings/copy-code";
import { clinicCode } from "@/lib/clinic-code";
import { Badge } from "@/components/ui/badge";
import { cn, fmtDateTime } from "@/lib/utils";
import type { Role } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users" };

const ROLE: Record<Role, string> = { doctor: "Doctor", staff: "Clinic staff", owner: "Owner", patient: "Patient" };
const PASSWORD_HINT = "At least 10 characters, with letters and numbers. They choose their own at the first sign-in.";
const what = (role: Role, title: string) => (title && title !== ROLE[role] ? `${ROLE[role]}, ${title}` : ROLE[role]);

export default async function UsersPage() {
  const me = await requireUser();
  const s = await db();
  const meta = new Map(
    (await q<{ id: number; last_login_at: Date | null; locked_until: Date | null; must_change_password: boolean; email: string | null; mobile: string | null }>(
      "SELECT id, last_login_at, locked_until, must_change_password, email, mobile FROM users WHERE role <> 'patient'"
    )).map((r) => [r.id, r])
  );
  const code = await clinicCode();
  const staff = s.users.filter((u) => u.role !== "patient").sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const doctors = staff.filter((u) => u.role === "doctor" && u.active);
  const active = staff.filter((u) => u.active).length;
  const load = (id: number) => s.patients.filter((p) => p.doctorId === id && p.status !== "erased").length;

  return (
    <SoftPage
      title="Users"
      text="People who can sign in to the clinic software. Patients sign in through the app."
      actions={
        <SidePanel title="Add a user" note="Give them the username and password in person." className={softPrimary} button={<><Plus className="size-[18px]" aria-hidden /> Add a user</>}>
          <SendForm action={createUser} submit="Add user">
            <SoftField label="Full name" name="name" required minLength={2} maxLength={80} autoComplete="off" autoFocus />
            <RolePick roles={["doctor", "staff", "owner"]} />
            <SoftField label="Title (optional)" name="title" maxLength={60} placeholder="MD Dermatology, Front desk" />
            <SoftField label="Username" name="username" required maxLength={32} autoCapitalize="none" spellCheck={false} autoComplete="off" hint="Small letters, numbers, dots or dashes." />
            <SoftField label="Temporary password" name="password" type="password" autoComplete="new-password" required maxLength={128} hint={PASSWORD_HINT} />
            <SoftField label="Email (optional)" name="email" type="email" maxLength={120} autoComplete="off" hint="For sign-in codes and a forgotten password." />
            <SoftField label="Mobile number (optional)" name="mobile" type="tel" maxLength={14} autoComplete="off" />
          </SendForm>
        </SidePanel>
      }
    >
      <Card delay={60}>
        <div className="flex flex-wrap items-center justify-between gap-x-[24px] gap-y-[16px] px-[15px] py-[18px] sm:px-[20px]">
          <div className="min-w-0 basis-[320px] grow">
            <h2 className="text-[18px] font-bold leading-[1.25] tracking-[-0.02em]">Clinic code</h2>
            <p className="mt-[4px] max-w-[62ch] text-[15px] text-[#48605b]">Doctors and staff type this code when they sign up, and get in at once. Give it only to your own team: it opens patient records.</p>
          </div>
          <p className="rounded-[12px] bg-[#e3f5ee] px-[18px] py-[9px] text-[24px] font-bold tabular-nums tracking-[0.06em]">{code}</p>
          <div className="flex flex-wrap gap-[8px] max-sm:w-full max-sm:[&>button]:flex-1">
            <CopyCode code={code} />
            <SidePanel title="Make a new code?" note="Do this when someone leaves, or when a stranger may have seen the code." button="New code" className={softQuiet}>
              <p className="mb-[18px]">The old code stops working at once. People who already joined keep their access.</p>
              <SendForm action={changeClinicCode} submit="Make a new code" />
            </SidePanel>
          </div>
        </div>
      </Card>

      <Card delay={120}>
        <CardHead title="Clinic team" tag={`${active} ${active === 1 ? "person" : "people"}`} />
        <ul>
          {staff.map((u) => {
            const m = meta.get(u.id);
            const locked = Boolean(m?.locked_until && m.locked_until > new Date());
            const last = m?.last_login_at ? fmtDateTime(m.last_login_at.toISOString()) : "never";
            const patients = u.role === "doctor" ? load(u.id) : 0;
            const others = doctors.filter((d) => d.id !== u.id);
            const mine = u.id === me.id;
            return (
              <li key={u.id} className="border-t border-[#dbe5e2]">
                <SidePanel
                  title={u.name}
                  note={`Username ${u.username}. Last sign-in: ${last}.`}
                  className="flex w-full items-center gap-[14px] px-[15px] py-[14px] text-left hover:bg-[#f3f7f6] sm:px-[20px]"
                  button={
                    <>
                      <Initials name={u.name} className={u.active ? undefined : "bg-[#eaf0ee] text-[#48605b]"} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-[9px] gap-y-[4px] text-[15.5px] font-semibold">
                          {u.name}{mine && " (you)"}
                          {!u.active && <Badge tone="critical">No access</Badge>}
                          {locked && <Badge tone="warn">Locked, wrong password too often</Badge>}
                          {m?.must_change_password && u.active && <Badge tone="info">Temporary password</Badge>}
                        </span>
                        <span className="mt-[2px] block text-[14px] text-[#48605b]">{what(u.role, u.title)}{u.role === "doctor" && `. ${patients} ${patients === 1 ? "patient" : "patients"}`}</span>
                      </span>
                      <span className="shrink-0 text-[14px] text-[#48605b] max-md:hidden">Last sign-in: {last}</span>
                      <ChevronRight className="size-[20px] shrink-0 text-[#48605b]" aria-hidden />
                    </>
                  }
                >
                  <SendForm action={updateUser} hidden={{ userId: u.id }} submit="Save changes">
                    <SoftField label="Full name" name="name" defaultValue={u.name} required minLength={2} maxLength={80} />
                    <RolePick roles={["doctor", "staff", "owner"]} value={u.role} />
                    <SoftField label="Title" name="title" defaultValue={u.title} maxLength={60} placeholder="MD Dermatology, Front desk" />
                    <SoftField label="Email" name="email" type="email" defaultValue={m?.email ?? ""} maxLength={120} />
                    <SoftField label="Mobile number" name="mobile" type="tel" defaultValue={m?.mobile ?? ""} maxLength={14} />
                  </SendForm>
                  {!mine && (
                    <div className="mt-[24px] grid gap-[10px] border-t border-[#dbe5e2] pt-[22px]">
                      {patients > 0 && others.length > 0 && (
                        <More label={`Move ${patients} ${patients === 1 ? "patient" : "patients"} to another doctor`}>
                          <SendForm action={reassignPatients} hidden={{ fromId: u.id }} submit="Move the patients">
                            <label className="block text-[14.5px] font-semibold">
                              <span className="mb-[6px] block">New doctor</span>
                              <select name="toId" className={softInput}>{others.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                            </label>
                          </SendForm>
                        </More>
                      )}
                      <More label={locked ? "Give a new password and unlock" : "Give a new password"}>
                        <SendForm action={resetUserPassword} hidden={{ userId: u.id }} submit="Save the new password">
                          <SoftField label="New temporary password" name="password" type="password" autoComplete="new-password" required maxLength={128} hint={`${PASSWORD_HINT} They are signed out everywhere.`} />
                        </SendForm>
                      </More>
                      {u.active ? (
                        <More label="Take away access" danger>
                          <p className="mb-[14px]">{u.name} is signed out at once and can&rsquo;t sign in. Everything they wrote stays. You can give access again at any time.</p>
                          <SendForm action={setUserActive} hidden={{ userId: u.id, active: 0 }} submit="Take away access" tone="danger" />
                        </More>
                      ) : (
                        <SendForm action={setUserActive} hidden={{ userId: u.id, active: 1 }} submit="Give access again" tone="quiet" />
                      )}
                    </div>
                  )}
                </SidePanel>
              </li>
            );
          })}
        </ul>
      </Card>
    </SoftPage>
  );
}

function RolePick({ roles, value }: { roles: Role[]; value?: Role }) {
  return (
    <fieldset>
      <legend className="mb-[6px] text-[14.5px] font-semibold">Role</legend>
      <div className="flex flex-wrap gap-[7px]">
        {roles.map((r) => (
          <label key={r} className="relative inline-flex h-[42px] cursor-pointer items-center rounded-[11px] border border-[#b9d0ca] px-[14px] text-[14.5px] font-semibold hover:bg-[#e3f5ee] has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
            <input type="radio" name="role" value={r} defaultChecked={r === value} required className="absolute inset-0 cursor-pointer opacity-0" />
            {ROLE[r]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A button-like line that opens the step below it. */
function More({ label, danger, children }: { label: string; danger?: boolean; children: React.ReactNode }) {
  return (
    <details className="group rounded-[13px] border border-[#b9d0ca] open:pb-[16px]">
      <summary className={cn("flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-[10px] rounded-[12px] px-[15px] py-[8px] text-[15px] font-semibold hover:bg-[#f3f7f6]", danger ? "text-[#b42323]" : "text-accent")}>
        {label}<ChevronRight className="size-[18px] shrink-0 transition-transform group-open:rotate-90" aria-hidden />
      </summary>
      <div className="px-[15px] pt-[10px]">{children}</div>
    </details>
  );
}
