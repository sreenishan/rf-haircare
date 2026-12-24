import {
  CalendarCheck,
  CalendarPlus,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  MessageCircleQuestion,
  PhoneCall,
  Receipt,
  Settings,
  ShieldCheck,
  Syringe,
  UserCog,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  CalendarCheck,
  CalendarPlus,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  MessageCircleQuestion,
  PhoneCall,
  Receipt,
  Settings,
  ShieldCheck,
  Syringe,
  UserCog,
  UserPlus,
  Users,
};

export function navIcon(name: string): LucideIcon {
  return ICONS[name] ?? LayoutDashboard;
}
