import type { Role } from "./types";

/**
 * Who may open what. Pure rules with no server imports, so the shell and the
 * server share one definition. A role may open the pages in its menu and the
 * extra prefixes listed under EXTRA.
 */
export type NavItem = { href: string; label: string; icon: string; /** Things waiting there, shown as a number in the menu. */ count?: number };

export const NAV_BY_ROLE: Record<Exclude<Role, "patient">, NavItem[]> = {
  doctor: [
    { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
    { href: "/appointments", label: "Appointments", icon: "CalendarPlus" },
    { href: "/questions", label: "Patient Questions", icon: "MessageCircleQuestion" },
    { href: "/followups", label: "Follow-ups", icon: "PhoneCall" },
    { href: "/patients", label: "Hair Patients", icon: "Users" },
    { href: "/reviews", label: "Review Scheduler", icon: "CalendarCheck" },
    { href: "/sessions", label: "Sessions", icon: "Syringe" },
    { href: "/templates", label: "Clinical Templates", icon: "ClipboardList" },
  ],
  staff: [
    { href: "/appointments", label: "Appointments", icon: "CalendarPlus" },
    { href: "/followups", label: "Follow-ups", icon: "PhoneCall" },
    { href: "/patients", label: "Hair Patients", icon: "Users" },
    { href: "/patients/referrals", label: "Skin Referrals", icon: "UserPlus" },
    { href: "/reviews", label: "Review Scheduler", icon: "CalendarCheck" },
    { href: "/sessions", label: "Sessions", icon: "Syringe" },
    { href: "/billing", label: "Packages & Billing", icon: "Receipt" },
  ],
  owner: [
    { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
    { href: "/appointments", label: "Appointments", icon: "CalendarPlus" },
    { href: "/followups", label: "Follow-ups", icon: "PhoneCall" },
    { href: "/patients", label: "Hair Patients", icon: "Users" },
    { href: "/reviews", label: "Review Scheduler", icon: "CalendarCheck" },
    { href: "/billing", label: "Packages & Billing", icon: "Receipt" },
    { href: "/compliance", label: "Privacy & Compliance", icon: "ShieldCheck" },
    { href: "/demo-requests", label: "Demo Requests", icon: "Inbox" },
    { href: "/users", label: "Users", icon: "UserCog" },
    { href: "/settings", label: "Clinic Settings", icon: "Settings" },
  ],
};

const EXTRA: Record<Exclude<Role, "patient">, string[]> = {
  doctor: ["/patients", "/print", "/reviews", "/account"],
  staff: ["/patients", "/print", "/account"],
  owner: ["/patients", "/print", "/account"],
};

export function canAccess(role: Role, pathname: string): boolean {
  if (role === "patient") return pathname === "/app" || pathname.startsWith("/app/");
  const prefixes = [...NAV_BY_ROLE[role].map((n) => n.href), ...EXTRA[role]];
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function landingFor(role: Role): string {
  if (role === "patient") return "/app";
  if (role === "staff") return "/appointments";
  return "/dashboard";
}

/** Who may do what, checked in every server action. */
export const CAN = {
  clinicalWrite: ["doctor"] as Role[],
  enrol: ["doctor", "staff"] as Role[],
  appointments: ["doctor", "staff", "owner"] as Role[],
  photos: ["doctor", "staff"] as Role[],
  sessions: ["doctor", "staff"] as Role[],
  billing: ["staff", "owner"] as Role[],
  reviews: ["doctor", "staff"] as Role[],
  followUps: ["doctor", "staff"] as Role[],
  consents: ["doctor", "staff"] as Role[],
  compliance: ["owner"] as Role[],
  export: ["doctor", "owner"] as Role[],
  templates: ["doctor"] as Role[],
  settings: ["owner"] as Role[],
  users: ["owner"] as Role[],
  demoRequests: ["owner"] as Role[],
};
