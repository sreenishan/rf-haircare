import type { Role, User } from "./types";

/**
 * Who may open what and do what. Pure rules with no server imports, so the
 * shell and the server share one definition. Each role has its usual rights;
 * the owner can switch single rights on or off for one doctor or staff member.
 */

type Rule = {
  label: string;
  hint: string;
  /** Roles that have this right without any change. */
  usual: Role[];
  /** Roles for which the owner may switch it. */
  switchable: Role[];
  /** Useless without this other right. */
  needs?: Permission;
};

export type Permission =
  | "appointments" | "enrol" | "records" | "photos" | "sessions" | "reviews" | "followUps" | "consents" | "leave"
  | "packages" | "billing" | "reports" | "export" | "templates" | "compliance" | "settings" | "demoRequests"
  | "clinicalWrite" | "users";

const TEAM: Role[] = ["doctor", "staff"];

export const RULES: Record<Permission, Rule> = {
  appointments: { label: "Appointments and live queue", hint: "Book, move and check in visits", usual: ["doctor", "staff", "owner"], switchable: TEAM },
  followUps: { label: "Follow-up calls", hint: "Call patients who went quiet", usual: TEAM, switchable: TEAM },
  reviews: { label: "Reviews", hint: "Book and move review visits", usual: TEAM, switchable: TEAM },
  leave: { label: "Doctors' leave", hint: "Mark when any doctor is away. Doctors can always mark their own", usual: ["staff", "owner"], switchable: TEAM },
  records: { label: "Open patient records", hint: "Case sheet, photos, medicines and history", usual: ["doctor", "staff", "owner"], switchable: ["staff"] },
  enrol: { label: "Add patients", hint: "New patients, their questionnaire and app code", usual: TEAM, switchable: TEAM, needs: "records" },
  photos: { label: "Take photos", hint: "Standard hair photos at the clinic", usual: TEAM, switchable: TEAM, needs: "records" },
  sessions: { label: "Treatment sessions", hint: "PRP, GFC and other sessions", usual: TEAM, switchable: TEAM },
  consents: { label: "Consent forms", hint: "Record or withdraw a signed consent", usual: TEAM, switchable: TEAM, needs: "records" },
  export: { label: "Export patient reports", hint: "Every export is written down", usual: ["doctor", "owner"], switchable: TEAM, needs: "records" },
  packages: { label: "Sell packages", hint: "Sell a course of sessions and take the advance", usual: ["doctor", "staff", "owner"], switchable: TEAM, needs: "records" },
  billing: { label: "Billing", hint: "See what is owed and take payments", usual: ["staff", "owner"], switchable: TEAM },
  reports: { label: "Reports", hint: "Numbers for any dates. Money shows only with Billing", usual: ["doctor", "owner"], switchable: TEAM },
  templates: { label: "Clinical templates", hint: "Ready treatment plans, packages and products", usual: ["doctor"], switchable: ["doctor"] },
  compliance: { label: "Privacy and activity log", hint: "Erase requests, data breaches, who did what", usual: ["owner"], switchable: TEAM },
  settings: { label: "Clinic settings", hint: "Clinic details, home photos and exports", usual: ["owner"], switchable: TEAM },
  demoRequests: { label: "Demo requests", hint: "Messages from the website", usual: ["owner"], switchable: TEAM },
  // Never switchable: only doctors write in the medical record, only owners manage people.
  clinicalWrite: { label: "Medical notes and prescriptions", hint: "Doctors only", usual: ["doctor"], switchable: [] },
  users: { label: "Users and clinics", hint: "Owners only", usual: ["owner"], switchable: [] },
};

/** The switches on a person's page, in the order a clinic works. */
export const PERMISSION_GROUPS: { title: string; keys: Permission[] }[] = [
  { title: "Front desk", keys: ["appointments", "followUps", "reviews", "leave"] },
  { title: "Patients", keys: ["records", "enrol", "photos", "sessions", "consents", "export"] },
  { title: "Money", keys: ["packages", "billing", "reports"] },
  { title: "Running the clinic", keys: ["templates", "compliance", "settings", "demoRequests"] },
];

export type Who = Pick<User, "role" | "permissions">;

export function can(user: Who, what: Permission): boolean {
  const rule = RULES[what];
  if (rule.needs && !can(user, rule.needs)) return false;
  // A right that may not be switched for this role ignores anything stored.
  const own = rule.switchable.includes(user.role) ? user.permissions?.[what] : undefined;
  return own ?? rule.usual.includes(user.role);
}

export type NavItem = { href: string; label: string; icon: string; /** Things waiting there, shown as a number in the menu. */ count?: number };

const NAV: (NavItem & { show: (u: Who) => boolean })[] = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard", show: (u) => u.role !== "staff" },
  { href: "/appointments", label: "Appointments", icon: "CalendarPlus", show: (u) => can(u, "appointments") },
  { href: "/queue", label: "Live Queue", icon: "ListOrdered", show: (u) => can(u, "appointments") },
  { href: "/questions", label: "Patient Questions", icon: "MessageCircleQuestion", show: (u) => u.role === "doctor" },
  // The owner sees how follow-ups and reviews go, without doing them.
  { href: "/followups", label: "Follow-ups", icon: "PhoneCall", show: (u) => u.role === "owner" || can(u, "followUps") },
  { href: "/patients", label: "Hair Patients", icon: "Users", show: (u) => can(u, "records") },
  { href: "/patients/referrals", label: "Skin Referrals", icon: "UserPlus", show: (u) => u.role === "staff" && can(u, "enrol") },
  { href: "/reviews", label: "Review Scheduler", icon: "CalendarCheck", show: (u) => u.role === "owner" || can(u, "reviews") },
  { href: "/sessions", label: "Sessions", icon: "Syringe", show: (u) => can(u, "sessions") },
  { href: "/leave", label: "Doctors' Leave", icon: "CalendarOff", show: (u) => u.role === "doctor" || can(u, "leave") },
  { href: "/billing", label: "Packages & Billing", icon: "Receipt", show: (u) => can(u, "billing") },
  { href: "/reports", label: "Reports", icon: "ChartColumn", show: (u) => can(u, "reports") },
  { href: "/templates", label: "Clinical Templates", icon: "ClipboardList", show: (u) => can(u, "templates") },
  { href: "/compliance", label: "Privacy & Compliance", icon: "ShieldCheck", show: (u) => can(u, "compliance") },
  { href: "/demo-requests", label: "Demo Requests", icon: "Inbox", show: (u) => can(u, "demoRequests") },
  { href: "/users", label: "Users", icon: "UserCog", show: (u) => can(u, "users") },
  { href: "/settings", label: "Clinic Settings", icon: "Settings", show: (u) => can(u, "settings") },
];

export const navFor = (user: Who): NavItem[] => (user.role === "patient" ? [] : NAV.filter((n) => n.show(user)).map(({ show: _show, ...n }) => n));

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");

export function canAccess(user: Who, pathname: string): boolean {
  if (user.role === "patient") return under(pathname, "/app");
  if (under(pathname, "/account")) return true;
  if (under(pathname, "/print/invoice")) return can(user, "billing") || can(user, "packages");
  if (under(pathname, "/print")) return can(user, "records");
  // A doctor opens the calls of their own patients even without the booking pages.
  if (user.role === "doctor" && /^\/(reviews|appointments)\/\d+\/room$/.test(pathname)) return true;

  return navFor(user).some((n) => under(pathname, n.href));
}

/** The first page after signing in. */
export function landingFor(user: Who): string {
  if (user.role === "patient") return "/app";
  return navFor(user)[0]?.href ?? "/account";
}
