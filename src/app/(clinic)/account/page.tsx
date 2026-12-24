import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/constants";
import { changePassword, updateName, updateUsername } from "@/app/actions/auth";
import { q } from "@/lib/pg";
import { Card, CardHead, Initials, SoftField, SoftPage, softPrimary, softQuiet } from "@/components/ui/soft";
import { ErrorBanner, Notice } from "@/components/form-bits";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

const USERNAME_CHANGE_LIMIT = 2;
const line = "flex flex-wrap items-center justify-between gap-x-[14px] gap-y-[8px] border-t border-[#eddfbc] px-[20px] py-[14px]";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string; edit?: string }> }) {
  const user = await requireUser();
  const { error, edit } = await searchParams;
  const [row] = await q<{ username_changes: number }>("SELECT username_changes FROM users WHERE id = $1", [user.id]);
  const left = USERNAME_CHANGE_LIMIT - (row?.username_changes ?? 0);
  const times = `${left} ${left === 1 ? "time" : "times"}`;

  return (
    <SoftPage title="My account" text="Ask the clinic owner to change your role or title.">
      <ErrorBanner message={error} />
      {user.mustChangePassword && <Notice tone="warn">You signed in with a temporary password. Choose your own password to continue.</Notice>}
      <div className="grid items-start gap-[18px] xl:grid-cols-2">
        <Card delay={60}>
          <div className="flex items-center gap-[15px] px-[20px] py-[20px]">
            <Initials name={user.name} className="size-[60px] text-[19px]" />
            <div className="min-w-0">
              <h2 className="text-[20px] font-bold leading-[1.25] tracking-[-0.02em]">{user.name}</h2>
              <p className="text-[15px] text-[#2f5242]">{ROLE_LABEL[user.role]}{user.title && !ROLE_LABEL[user.role].includes(user.title) && `, ${user.title}`}</p>
            </div>
          </div>
          {edit === "name" ? (
            <EditLine action={updateName}><SoftField label="Name" name="name" defaultValue={user.name} required maxLength={80} autoFocus /></EditLine>
          ) : (
            <Line label="Name" value={user.name} href="/account?edit=name" />
          )}
          {edit === "username" && left > 0 ? (
            <EditLine action={updateUsername}><SoftField label="Username" name="username" defaultValue={user.username} required maxLength={30} autoCapitalize="none" spellCheck={false} autoFocus hint={`Small letters, numbers, dots and dashes. You can change it ${times} more.`} /></EditLine>
          ) : (
            <Line label="Username" value={user.username} href={left > 0 ? "/account?edit=username" : undefined} note={left > 0 ? `You can change it ${times} more` : "You already changed it twice"} />
          )}
        </Card>

        <Card delay={120}>
          <CardHead title="Change password" />
          <form action={changePassword} className="grid gap-[16px] px-[20px] pb-[22px]">
            <SoftField label="Current password" name="current" type="password" autoComplete="current-password" required maxLength={128} />
            <SoftField label="New password" name="password" type="password" autoComplete="new-password" required maxLength={128} hint="At least 10 characters, with letters and numbers." />
            <SoftField label="New password again" name="confirm" type="password" autoComplete="new-password" required maxLength={128} />
            <button type="submit" className={cn(softPrimary, "h-[48px] sm:justify-self-start sm:px-[22px]")}>Change password</button>
          </form>
        </Card>
      </div>
    </SoftPage>
  );
}

function Line({ label, value, href, note }: { label: string; value: string; href?: string; note?: string }) {
  return (
    <div className={line}>
      <div className="min-w-0">
        <p className="text-[14px] text-[#2f5242]">{label}</p>
        <p className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{value}</p>
        {note && <p className="mt-[2px] text-[14px] text-[#2f5242]">{note}</p>}
      </div>
      {href && <Link href={href} scroll={false} aria-label={`Change ${label.toLowerCase()}`} className={softQuiet}>Change</Link>}
    </div>
  );
}

function EditLine({ action, children }: { action: (fd: FormData) => Promise<void>; children: React.ReactNode }) {
  return (
    <form action={action} className={line}>
      <div className="w-full">{children}</div>
      <div className="flex gap-[8px]">
        <button type="submit" className={softPrimary}>Save</button>
        <Link href="/account" scroll={false} className={softQuiet}>Cancel</Link>
      </div>
    </form>
  );
}
