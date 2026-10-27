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
import { canAny } from "@/shared/lib/can";
import type { PermissionKey } from "@/shared/types/permission";

export interface NavFeatures {
  usesCommission?: boolean;
}

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  countKey?: string;
  anyOf?: readonly PermissionKey[];
  feature?: keyof NavFeatures;
  withoutFeature?: { label: string; anyOf: readonly PermissionKey[] };
  withoutPermission?: { label: string; anyOf: readonly PermissionKey[] };
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: "OPERAÇÃO",
    items: [
      { href: "/dashboard",    label: "Dashboard",     icon: LayoutDashboard, anyOf: ["dashboard.view", "appointments.view-own"],
        withoutPermission: { label: "Meu dia", anyOf: ["dashboard.view"] } },
      { href: "/appointments", label: "Agenda",        icon: CalendarDays,    anyOf: ["appointments.view-all", "appointments.view-own"], countKey: "appointments" },
      { href: "/patients",     label: "Pacientes",     icon: Users,           anyOf: ["patients.view", "medical-records.view"] },
      { href: "/procedures",   label: "Procedimentos", icon: ClipboardList,   anyOf: ["settings.manage-services"] },
    ],
  },
  {
    label: "GESTÃO",
    items: [
      { href: "/financial",    label: "Comissões",             icon: CreditCard, anyOf: ["financial.view-own-commissions", "financial.view-reports"], feature: "usesCommission",
        withoutFeature: { label: "Financeiro", anyOf: ["financial.view-reports"] } },
      { href: "/professionals",label: "Profissionais",         icon: UserCog,    anyOf: ["professionals.view"] },
      { href: "/rooms",        label: "Salas e equipamentos",  icon: DoorOpen,   anyOf: ["resources.manage"] },
      { href: "/analytics",    label: "Recomendações",         icon: Sparkles,   anyOf: ["analytics.view"] },
    ],
  },
  {
    label: "AJUSTES",
    items: [
      { href: "/settings", label: "Configurações", icon: Settings },
    ],
  },
];

function isAllowed(item: NavItem, permissions: readonly string[] | undefined): boolean {
  return !item.anyOf || canAny(permissions, item.anyOf);
}

function labeledByPermission(item: NavItem, permissions: readonly string[] | undefined): NavItem {
  const fallback = item.withoutPermission;
  if (!fallback || canAny(permissions, fallback.anyOf)) return item;

  return { ...item, label: fallback.label };
}

function resolveItem(
  item: NavItem,
  permissions: readonly string[] | undefined,
  features: NavFeatures,
): NavItem | null {
  if (!isAllowed(item, permissions)) return null;
  if (!item.feature || features[item.feature] !== false) return labeledByPermission(item, permissions);

  const fallback = item.withoutFeature;
  if (!fallback || !canAny(permissions, fallback.anyOf)) return null;

  return { ...item, label: fallback.label };
}

export function visibleNav(
  permissions: readonly string[] | undefined,
  features: NavFeatures = {},
): NavGroup[] {
  return NAV.map((group) => ({
    ...group,
    items: group.items
      .map((item) => resolveItem(item, permissions, features))
      .filter((item): item is NavItem => item !== null),
  })).filter((group) => group.items.length > 0);
}
