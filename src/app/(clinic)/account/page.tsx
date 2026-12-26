import { requireUser } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/constants";
import { changePassword } from "@/app/actions/auth";
import { PageHeader, Panel } from "@/components/ui/panel";
import { Button } from "@/components/ui/button";
import { Field, FieldGrid, Input } from "@/components/ui/field";
import { ErrorBanner, KV, Notice } from "@/components/form-bits";

export const dynamic = "force-dynamic";
export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  return (
    <>
      <PageHeader title="My account" subtitle="Your sign-in details. Ask the clinic owner to change your name, role or title." />
      <ErrorBanner message={error} />
      <div className="grid max-w-[760px] gap-[20px]">
        {user.mustChangePassword && (
          <Notice tone="warn">You signed in with a temporary password. Choose your own password to continue.</Notice>
        )}
        <Panel title="Profile">
          <div className="grid gap-[12px] sm:grid-cols-3">
            <KV label="Name">{user.name}</KV>
            <KV label="Username"><span className="font-mono">{user.username}</span></KV>
            <KV label="Role">{ROLE_LABEL[user.role]}{user.title ? ` · ${user.title}` : ""}</KV>
          </div>
        </Panel>
        <Panel title="Change password">
          <form action={changePassword}>
            <FieldGrid>
              <Field label="Current password" required span={12}><Input name="current" type="password" autoComplete="current-password" required maxLength={128} /></Field>
              <Field label="New password" required span={6} hint="At least 10 characters with letters and numbers."><Input name="password" type="password" autoComplete="new-password" required maxLength={128} /></Field>
              <Field label="Confirm new password" required span={6}><Input name="confirm" type="password" autoComplete="new-password" required maxLength={128} /></Field>
            </FieldGrid>
            <div className="mt-[20px] flex justify-end"><Button type="submit">Change password</Button></div>
          </form>
        </Panel>
      </div>
    </>
  );
}
