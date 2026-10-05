"use client";

import { CalendarOff, MoreHorizontal, Pencil, UserCheck, UserX } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui";
import { useCan } from "@/shared/providers/permissions-provider";
import type { Professional } from "@/shared/types/professional";

export interface ProfessionalActions {
  onEdit: (professional: Professional) => void;
  onAbsences: (professional: Professional) => void;
  onToggleActive: (professional: Professional) => void;
  canToggleActive: (professional: Professional) => boolean;
}

interface ProfessionalActionsMenuProps {
  professional: Professional;
  actions: ProfessionalActions;
}

export function ProfessionalActionsMenu({
  professional,
  actions,
}: Readonly<ProfessionalActionsMenuProps>) {
  if (!useCan("professionals.manage")) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 shrink-0"
          aria-label={`Ações de ${professional.name}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => actions.onEdit(professional)}>
          <Pencil />
          Editar
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onAbsences(professional)}>
          <CalendarOff />
          Ausências
        </DropdownMenuItem>
        {actions.canToggleActive(professional) && (
          <DropdownMenuItem
            onSelect={() => actions.onToggleActive(professional)}
            className={professional.is_active ? "text-danger-fg" : undefined}
          >
            {professional.is_active ? <UserX /> : <UserCheck />}
            {professional.is_active ? "Desativar" : "Reativar"}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
