"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Button, Card, LuxBadge, LuxToggle } from "@/shared/ui";
import type { Procedure } from "@/shared/types/procedure";

interface ProcedureCardProps {
  procedure: Procedure;
  busy: boolean;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value)
  );
}

export function ProcedureCard({
  procedure,
  busy,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<ProcedureCardProps>) {
  return (
    <Card className="p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{procedure.name}</h3>
        {procedure.category_label && (
          <LuxBadge className="shrink-0">{procedure.category_label}</LuxBadge>
        )}
      </div>
      <div className="text-body-sm text-neutral-600 space-y-1">
        <p>{procedure.duration_minutes} min · {formatCurrency(procedure.price)}</p>
        {procedure.description && <p className="line-clamp-2">{procedure.description}</p>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <LuxToggle
            checked={procedure.is_active}
            disabled={busy}
            label={`Procedimento ativo: ${procedure.name}`}
            onCheckedChange={onToggleActive}
          />
          <span className="text-caption">Ativo</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${procedure.name}`}
            disabled={busy}
            onClick={onEdit}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Excluir ${procedure.name}`}
            className="text-danger-fg hover:text-danger-fg"
            disabled={busy}
            onClick={onDelete}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
