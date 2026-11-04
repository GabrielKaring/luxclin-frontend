"use client";

import {
  Building2,
  CreditCard,
  FileUp,
  HelpCircle,
  KeyRound,
  ShieldCheck,
  Users,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui";

export const SETTINGS_SECTIONS = [
  { id: "clinic", label: "Clínica", icon: Building2 },
  { id: "team", label: "Equipe", icon: Users },
  { id: "permissions", label: "Permissões", icon: KeyRound },
  { id: "import", label: "Importar pacientes", icon: FileUp },
  { id: "subscription", label: "Assinatura", icon: CreditCard },
  { id: "security", label: "Segurança", icon: ShieldCheck },
  { id: "help", label: "Ajuda", icon: HelpCircle },
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]["id"];

interface SettingsNavProps {
  active: SettingsSection;
  available: readonly SettingsSection[];
  onSelect: (section: SettingsSection) => void;
}

export function SettingsNav({ active, available, onSelect }: Readonly<SettingsNavProps>) {
  const sections = SETTINGS_SECTIONS.filter((section) => available.includes(section.id));

  function handleChange(value: string) {
    const section = sections.find((candidate) => candidate.id === value);
    if (section) onSelect(section.id);
  }

  return (
    <nav aria-label="Seções das configurações">
      <div className="xl:hidden">
        <Select value={active} onValueChange={handleChange}>
          <SelectTrigger aria-label="Seção das configurações">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => {
              const Icon = section.icon;

              return (
                <SelectItem key={section.id} value={section.id}>
                  <span className="flex items-center gap-2">
                    <Icon className="size-4 shrink-0" />
                    {section.label}
                  </span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      <div className="hidden gap-1 xl:flex xl:flex-col">
        {sections.map((section) => {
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
      </div>
    </nav>
  );
}
