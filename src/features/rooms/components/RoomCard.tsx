"use client";

import { Pencil, Trash2 } from "lucide-react";
import { Button, Card, LuxBadge, LuxToggle } from "@/shared/ui";
import type { Room } from "@/shared/types/room";

interface RoomCardProps {
  room: Room;
  busy: boolean;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function RoomCard({
  room,
  busy,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<RoomCardProps>) {
  return (
    <Card className="p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{room.name}</h3>
        {!room.is_active && <LuxBadge variant="danger">Inativa</LuxBadge>}
      </div>
      <p className="text-body-sm text-neutral-600">
        Capacidade: {room.capacity} {room.capacity === 1 ? "pessoa" : "pessoas"}
      </p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <LuxToggle
            checked={room.is_active}
            disabled={busy}
            label={`Sala ativa: ${room.name}`}
            onCheckedChange={onToggleActive}
          />
          <span className="text-caption">Ativa</span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Editar ${room.name}`}
            disabled={busy}
            onClick={onEdit}
          >
            <Pencil className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Excluir ${room.name}`}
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
