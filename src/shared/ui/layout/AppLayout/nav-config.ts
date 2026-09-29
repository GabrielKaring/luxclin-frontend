import {
  LayoutDashboard,
  CalendarDays,
  Users,
  ClipboardList,
  CreditCard,
  UserCog,
  DoorOpen,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { PRIVILEGED_ROLES, SCHEDULING_ROLES, type UserRole } from "@/shared/types/user";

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
  withoutFeature?: { label: string; roles: UserRole[] };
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
      { href: "/appointments", label: "Agenda",        icon: CalendarDays, countKey: "appointments", roles: SCHEDULING_ROLES },
      { href: "/patients",     label: "Pacientes",     icon: Users },
      { href: "/procedures",   label: "Procedimentos", icon: ClipboardList },
    ],
  },
  {
    label: "GESTÃO",
    items: [
      { href: "/financial",    label: "Comissões",             icon: CreditCard, roles: COMMISSION_ROLES, feature: "usesCommission",
        withoutFeature: { label: "Financeiro", roles: PRIVILEGED_ROLES } },
      { href: "/professionals",label: "Profissionais",         icon: UserCog,    roles: PRIVILEGED_ROLES },
      { href: "/rooms",        label: "Salas e equipamentos",  icon: DoorOpen,   roles: PRIVILEGED_ROLES },
      { href: "/analytics",    label: "Recomendações",         icon: Sparkles,   roles: PRIVILEGED_ROLES },
    ],
  },
  {
    label: "AJUSTES",
    items: [
      { href: "/settings", label: "Configurações", icon: Settings },
    ],
  },
];

function hasRole(item: NavItem, roles: string[]): boolean {
  return !item.roles || item.roles.some((role) => roles.includes(role));
}

function resolveItem(item: NavItem, roles: string[], features: NavFeatures): NavItem | null {
  if (!hasRole(item, roles)) return null;
  if (!item.feature || features[item.feature] !== false) return item;

  const fallback = item.withoutFeature;
  if (!fallback?.roles.some((role) => roles.includes(role))) return null;

  return { ...item, label: fallback.label };
}

export function visibleNav(roles: string[] | undefined, features: NavFeatures = {}): NavGroup[] {
  const userRoles = roles ?? [];

  return NAV.map((group) => ({
    ...group,
    items: group.items
      .map((item) => resolveItem(item, userRoles, features))
      .filter((item): item is NavItem => item !== null),
  })).filter((group) => group.items.length > 0);
}
