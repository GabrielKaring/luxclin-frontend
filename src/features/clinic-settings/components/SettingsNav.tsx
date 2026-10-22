"use client";

import { Building2, CreditCard, KeyRound, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export const SETTINGS_SECTIONS = [
  { id: "clinic", label: "Clínica", icon: Building2 },
  { id: "team", label: "Equipe", icon: Users },
  { id: "permissions", label: "Permissões", icon: KeyRound },
  { id: "subscription", label: "Assinatura", icon: CreditCard },
  { id: "security", label: "Segurança", icon: ShieldCheck },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

interface SettingsNavProps {
  active: SettingsSection;
  available: readonly SettingsSection[];
  onSelect: (section: SettingsSection) => void;
}

export function SettingsNav({ active, available, onSelect }: Readonly<SettingsNavProps>) {
  return (
    <nav aria-label="Seções das configurações" className="flex gap-1 overflow-x-auto lg:flex-col">
      {SETTINGS_SECTIONS.filter((section) => available.includes(section.id)).map((section) => {
        const Icon = section.icon;
        const current = section.id === active;

        return (
          <button
            key={section.id}
            type="button"
            aria-current={current ? "page" : undefined}
            onClick={() => onSelect(section.id)}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-2 text-left text-body-sm transition-colors pointer-coarse:min-h-11",
              current
                ? "bg-primary-50 text-primary-800"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}
