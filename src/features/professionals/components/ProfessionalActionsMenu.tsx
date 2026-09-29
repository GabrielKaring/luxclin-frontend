"use client";

import { MoreHorizontal, Pencil } from "lucide-react";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui";
import type { Professional } from "@/shared/types/professional";

interface ProfessionalActionsMenuProps {
  professional: Professional;
  onEdit: (professional: Professional) => void;
}

export function ProfessionalActionsMenu({
  professional,
  onEdit,
}: Readonly<ProfessionalActionsMenuProps>) {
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
        <DropdownMenuItem onSelect={() => onEdit(professional)}>
          <Pencil />
          Editar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
