import { CalendarDays, History, Home, ShieldCheck, type LucideIcon } from "lucide-react";

export interface PortalNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const PORTAL_NAV: readonly PortalNavItem[] = [
  { href: "/portal", label: "Início", icon: Home },
  { href: "/portal/appointments", label: "Agendamentos", icon: CalendarDays },
  { href: "/portal/history", label: "Histórico", icon: History },
  { href: "/portal/privacy", label: "Privacidade", icon: ShieldCheck },
];
