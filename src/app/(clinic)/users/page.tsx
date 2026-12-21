import { db } from "@/lib/store";
import { q } from "@/lib/pg";
import { requireUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/constants";
import { approveRequest, createUser, reassignPatients, rejectRequest, resetUserPassword, setUserActive, updateUser } from "@/app/actions/users";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, FieldGrid, Input, Select } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/form-bits";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users" };

const PW_HINT = "At least 10 characters with letters and numbers. They must change it at first sign-in.";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const me = await requireUser();
  const { error } = await searchParams;
  const s = await db();
  const meta = new Map(
    (await q<{ id: number; last_login_at: Date | null; locked_until: Date | null; must_change_password: boolean; email: string | null; mobile: string | null }>(
      "SELECT id, last_login_at, locked_until, must_change_password, email, mobile FROM users WHERE role <> 'patient'"
    )).map((r) => [r.id, r])
  );
  const requests = await q<{ id: number; name: string; mobile: string; email: string; role: string; title: string; username: string; created_at: Date; verified_at: Date | null }>(
    "SELECT id, name, mobile, email, role, title, username, created_at, verified_at FROM access_requests WHERE status = 'pending' ORDER BY created_at"
  );
  const staff = s.users.filter((u) => u.role !== "patient").sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  const doctors = staff.filter((u) => u.role === "doctor" && u.active);
  const load = (id: number) => s.patients.filter((p) => p.doctorId === id && p.status !== "erased").length;

  return (
    <>
      <PageHeader title="Users" subtitle="Doctors, clinic staff and owners who can sign in to the clinic software. Patients sign in through the app." />
      <ErrorBanner message={error} />
      <div className="grid max-w-[1100px] gap-[20px]">
        {requests.length > 0 && (
          <Panel title={`Access requests (${requests.length})`}>
            <p className="-mt-[4px] mb-[12px] text-[12.5px] text-ink-3">
              People who registered on the sign-in page. They can&rsquo;t sign in until you approve them. Check that you know each person before approving.
            </p>
            <ul className="divide-y divide-line">
              {requests.map((r) => (
                <li key={r.id} className="py-[14px] first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="text-[14px] font-medium text-ink">{r.name}</span>
                    <span className="font-mono text-[12.5px] text-ink-3">{r.username}</span>
                    <Badge tone="info">Asked to join as {r.role === "doctor" ? "doctor" : "clinic staff"}</Badge>
                    {r.verified_at ? <Badge tone="ok">Email confirmed</Badge> : <Badge tone="warn">Email not confirmed</Badge>}
                  </div>
                  <p className="mt-[2px] text-[12.5px] text-ink-3">
                    {r.title || "No title"} · {r.email} · {r.mobile} · Requested {fmtDateTime(r.created_at.toISOString())}
                  </p>
                  <div className="mt-[10px] flex flex-wrap items-center gap-[10px]">
                    <form action={approveRequest} className="flex flex-wrap items-center gap-[10px]">
                      <input type="hidden" name="requestId" value={r.id} />
                      <Select name="role" defaultValue={r.role} aria-label={`Role for ${r.name}`} className="w-auto min-w-[150px] max-sm:w-full">
                        <option value="doctor">Doctor</option>
                        <option value="staff">Clinic staff</option>
                      </Select>
                      <Input name="title" defaultValue={r.title} aria-label={`Title for ${r.name}`} placeholder="Title" className="w-full sm:w-[200px]" maxLength={60} />
                      <Button type="submit">Approve</Button>
                    </form>
                    <form action={rejectRequest}>
                      <input type="hidden" name="requestId" value={r.id} />
                      <Button type="submit" variant="secondary">Reject</Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        <Panel title="Add a user">
          <form action={createUser}>
            <FieldGrid>
              <Field label="Full name" required span={4}><Input name="name" required maxLength={80} /></Field>
              <Field label="Username" required span={4} hint="Lowercase letters, numbers, dots or dashes."><Input name="username" required maxLength={32} autoCapitalize="none" spellCheck={false} /></Field>
              <Field label="Role" required span={4}>
                <Select name="role" required defaultValue="">
                  <option value="" disabled>Choose…</option>
                  <option value="doctor">Doctor (dermatologist)</option>
                  <option value="staff">Clinic staff</option>
                  <option value="owner">Clinic owner</option>
                </Select>
              </Field>
              <Field label="Title" span={4}><Input name="title" maxLength={60} placeholder="e.g. MD Dermatology, Front desk" /></Field>
              <Field label="Email" span={4} hint="For email sign-in codes and password reset."><Input name="email" type="email" maxLength={120} autoComplete="off" /></Field>
              <Field label="Mobile number" span={4}><Input name="mobile" type="tel" inputMode="tel" maxLength={14} placeholder="10-digit number" /></Field>
              <Field label="Temporary password" required span={4} hint={PW_HINT}><Input name="password" type="password" autoComplete="new-password" required maxLength={128} /></Field>
            </FieldGrid>
            <div className="mt-[20px] flex justify-end"><Button type="submit">Add user</Button></div>
          </form>
        </Panel>

        <Panel title={`Clinic users (${staff.filter((u) => u.active).length} active)`}>
          <ul className="divide-y divide-line">
            {staff.map((u) => {
              const m = meta.get(u.id);
              const locked = m?.locked_until && m.locked_until > new Date();
              return (
                <li key={u.id} className="py-[14px] first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-[8px]">
                    <span className="text-[14px] font-medium text-ink">{u.name}</span>
                    <span className="font-mono text-[12.5px] text-ink-3">{u.username}</span>
                    <Badge tone={u.role === "owner" ? "accent" : "neutral"}>{ROLE_LABEL[u.role]}</Badge>
                    {!u.active && <Badge tone="critical">Deactivated</Badge>}
                    {locked && <Badge tone="warn">Locked after failed sign-ins</Badge>}
                    {m?.must_change_password && u.active && <Badge tone="info">Temporary password</Badge>}
                    {u.id === me.id && <Badge tone="ok">You</Badge>}
                  </div>
                  <p className="mt-[2px] text-[12.5px] text-ink-3">
                    {u.title || "No title"}{m?.email && ` · ${m.email}`}{m?.mobile && ` · ${m.mobile}`} · Last sign-in {m?.last_login_at ? fmtDateTime(m.last_login_at.toISOString()) : "never"}
                    {u.role === "doctor" && ` · ${load(u.id)} patient(s)`}
                  </p>
                  <details className="mt-[8px]">
                    <summary className="cursor-pointer text-[12.5px] font-medium text-accent">Manage</summary>
                    <div className="mt-[10px] grid gap-[14px] rounded-[10px] border border-line bg-surface-3 p-[14px] lg:grid-cols-2">
                      <form action={updateUser} className="space-y-[10px]">
                        <input type="hidden" name="userId" value={u.id} />
                        <div className="grid gap-[10px] sm:grid-cols-2">
                          <Input name="name" defaultValue={u.name} required aria-label="Full name" />
                          <Input name="title" defaultValue={u.title} aria-label="Title" placeholder="Title" />
                          <Input name="email" type="email" defaultValue={m?.email ?? ""} aria-label="Email" placeholder="Email" maxLength={120} />
                          <Input name="mobile" type="tel" defaultValue={m?.mobile ?? ""} aria-label="Mobile number" placeholder="Mobile number" maxLength={14} />
                          <Select name="role" defaultValue={u.role} aria-label="Role">
                            <option value="doctor">Doctor</option>
                            <option value="staff">Clinic staff</option>
                            <option value="owner">Clinic owner</option>
                          </Select>
                          <Button type="submit" variant="secondary">Save details</Button>
                        </div>
                      </form>
                      {u.id !== me.id && (
                        <form action={resetUserPassword} className="space-y-[10px]">
                          <input type="hidden" name="userId" value={u.id} />
                          <div className="grid gap-[10px] sm:grid-cols-[1fr_auto]">
                            <Input name="password" type="password" autoComplete="new-password" required maxLength={128} aria-label="New temporary password" placeholder="New temporary password" />
                            <Button type="submit" variant="secondary">Reset password</Button>
                          </div>
                          <p className="text-[12px] text-ink-3">Also unlocks the account and signs them out everywhere.</p>
                        </form>
                      )}
                      {u.role === "doctor" && load(u.id) > 0 && doctors.some((d) => d.id !== u.id) && (
                        <form action={reassignPatients} className="flex flex-wrap items-center gap-[10px]">
                          <input type="hidden" name="fromId" value={u.id} />
                          <span className="text-[13px] text-ink-2">Move their patients to</span>
                          <Select name="toId" aria-label="Doctor to move patients to" className="w-auto min-w-[180px]">
                            {doctors.filter((d) => d.id !== u.id).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                          </Select>
                          <Button type="submit" variant="secondary">Move patients</Button>
                        </form>
                      )}
                      {u.id !== me.id && (
                        <form action={setUserActive} className="flex items-center">
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                          <Button type="submit" variant={u.active ? "danger" : "secondary"}>{u.active ? "Deactivate" : "Reactivate"}</Button>
                        </form>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}
