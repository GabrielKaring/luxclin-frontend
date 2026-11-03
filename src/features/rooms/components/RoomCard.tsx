"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { cn } from "@/shared/lib/utils";
import { Button, Card, LuxMeter, LuxSkeleton, LuxToggle } from "@/shared/ui";
import type { Room } from "@/shared/types/room";
import { RoomStatusBadge } from "./RoomStatusBadge";
import { occupancyTone, roomSituation, type RoomOccupancyState } from "../lib/occupancy";

interface RoomCardProps {
  room: Room;
  occupancy: RoomOccupancyState;
  busy: boolean;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function RoomOccupancy({ state }: Readonly<{ state: RoomOccupancyState }>) {
  const timeZone = useClinicTimezone();

  if (state.kind === "loading") {
    return (
      <output aria-label="Carregando ocupação" className="block space-y-2">
        <LuxSkeleton className="h-4 w-40" />
        <LuxSkeleton className="h-1.5 w-full" />
      </output>
    );
  }

  if (state.kind === "error") {
    return <p className="text-body-sm text-neutral-600">Ocupação indisponível</p>;
  }

  const { entry } = state;
  const situation = roomSituation(entry, timeZone);

  return (
    <>
      <p title={situation.text} className={cn("truncate text-body-sm", situation.className)}>
        {situation.text}
      </p>

      <LuxMeter
        label="Ocupação hoje"
        value={entry?.rate ?? null}
        tone={occupancyTone(entry?.rate ?? null)}
        emptyLabel={entry ? "Fechada" : undefined}
      />
    </>
  );
}

export function RoomCard({
  room,
  occupancy,
  busy,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<RoomCardProps>) {
  return (
    <Card className="p-5 flex min-w-0 flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{room.name}</h3>
        <RoomStatusBadge state={occupancy} />
      </div>
      <p className="text-body-sm text-neutral-600">
        Capacidade: {room.capacity} {room.capacity === 1 ? "pessoa" : "pessoas"}
      </p>

      <RoomOccupancy state={occupancy} />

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
