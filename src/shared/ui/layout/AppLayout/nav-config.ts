import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ClipboardList,
  CreditCard,
  UserCog,
  DoorOpen,
  Wrench,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { PRIVILEGED_ROLES, type UserRole } from "@/shared/types/user";

export interface NavFeatures {
  usesCommission?: boolean;
}

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  countKey?: string;
  roles?: UserRole[];
  feature?: keyof NavFeatures;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const COMMISSION_ROLES: UserRole[] = [...PRIVILEGED_ROLES, "professional"];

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
      { href: "/financial",    label: "Comissões",        icon: CreditCard, roles: COMMISSION_ROLES, feature: "usesCommission" },
      { href: "/professionals",label: "Profissionais",    icon: UserCog,    roles: PRIVILEGED_ROLES },
      { href: "/rooms",        label: "Salas & Recursos", icon: DoorOpen,   roles: PRIVILEGED_ROLES },
      { href: "/equipment",    label: "Equipamentos",     icon: Wrench,     roles: PRIVILEGED_ROLES },
    ],
  },
  {
    label: "AJUSTES",
    items: [
      { href: "/settings", label: "Configurações", icon: Settings, roles: PRIVILEGED_ROLES },
    ],
  },
];

function hasRole(item: NavItem, roles: string[]): boolean {
  return !item.roles || item.roles.some((role) => roles.includes(role));
}

function hasFeature(item: NavItem, features: NavFeatures): boolean {
  return !item.feature || features[item.feature] !== false;
}

export function visibleNav(roles: string[] | undefined, features: NavFeatures = {}): NavGroup[] {
  const userRoles = roles ?? [];

  return NAV.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasRole(item, userRoles) && hasFeature(item, features)),
  })).filter((group) => group.items.length > 0);
}
