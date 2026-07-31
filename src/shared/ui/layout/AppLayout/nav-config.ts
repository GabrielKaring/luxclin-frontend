import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ClipboardList,
  CreditCard,
  UserCog,
  DoorOpen,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  countKey?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: "OPERAÇÃO",
    items: [
      { href: "/dashboard",    label: "Dashboard",     icon: LayoutDashboard },
      { href: "/appointments", label: "Agenda",        icon: CalendarDays, countKey: "appointments" },
      { href: "/patients",     label: "Pacientes",     icon: Users },
      { href: "/procedures",   label: "Procedimentos", icon: ClipboardList },
    ],
  },
  {
    label: "GESTÃO",
    items: [
      { href: "/financial",    label: "Repasses",         icon: CreditCard },
      { href: "/professionals",label: "Profissionais",    icon: UserCog },
      { href: "/rooms",        label: "Salas & Recursos", icon: DoorOpen },
    ],
  },
  {
    label: "AJUSTES",
    items: [
      { href: "/settings", label: "Configurações", icon: Settings },
    ],
  },
];
