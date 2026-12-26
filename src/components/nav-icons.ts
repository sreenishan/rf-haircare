import {
  CalendarCheck,
  CalendarOff,
  CalendarPlus,
  ChartColumn,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  ListOrdered,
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
  CalendarOff,
  CalendarPlus,
  ChartColumn,
  ClipboardList,
  Inbox,
  LayoutDashboard,
  ListOrdered,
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
