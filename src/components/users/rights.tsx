import { savePermissions } from "@/app/actions/users";
import { PERMISSION_GROUPS, RULES } from "@/lib/access";
import { SendForm } from "@/components/ui/side-panel";
import type { User } from "@/lib/types";

/** Switches for what one person can open and do. */
export function RightsForm({ user }: { user: User }) {
  return (
    <SendForm action={savePermissions} hidden={{ userId: user.id, role: user.role }} submit="Save what they can do">
      {PERMISSION_GROUPS.map((g) => {
        const keys = g.keys.filter((k) => RULES[k].switchable.includes(user.role));
        return keys.length > 0 && (
          <fieldset key={g.title}>
            <legend className="mb-[2px] text-[14.5px] font-bold text-[#2f5242]">{g.title}</legend>
            {keys.map((k) => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-[16px] border-b border-[#eddfbc] py-[11px]">
                <span>
                  <b className="block text-[15px] font-semibold">{RULES[k].label}</b>
                  <span className="block text-[14px] text-[#2f5242]">{RULES[k].hint}{RULES[k].needs && user.role === "staff" && `. Needs "${RULES[RULES[k].needs].label}"`}</span>
                </span>
                <input type="checkbox" role="switch" name={k} defaultChecked={user.permissions?.[k] ?? RULES[k].usual.includes(user.role)} className="soft-switch" />
              </label>
            ))}
          </fieldset>
        );
      })}
      <p className="text-[14px] text-[#2f5242]">{user.role === "doctor" ? "Doctors always open records and write notes and prescriptions." : "Only doctors write medical notes and prescriptions."} Only owners manage users and clinics.</p>
    </SendForm>
  );
}
