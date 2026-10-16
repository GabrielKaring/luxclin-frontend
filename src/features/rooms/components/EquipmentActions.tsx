"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/shared/ui";

interface EquipmentActionsProps {
  name: string;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function EquipmentActions({ name, busy, onEdit, onDelete }: Readonly<EquipmentActionsProps>) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" aria-label={`Editar ${name}`} disabled={busy} onClick={onEdit}>
        <Pencil className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Excluir ${name}`}
        className="text-danger-fg hover:text-danger-fg"
        disabled={busy}
        onClick={onDelete}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}
