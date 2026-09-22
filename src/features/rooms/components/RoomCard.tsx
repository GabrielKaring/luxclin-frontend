"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { cn } from "@/shared/lib/utils";
import { Button, Card, LuxMeter, LuxToggle } from "@/shared/ui";
import type { Room, RoomOccupancyEntry } from "@/shared/types/room";
import { RoomStatusBadge } from "./RoomStatusBadge";
import { maintenanceLabel, occupancyTone, inUseLabel } from "../lib/occupancy";

interface RoomCardProps {
  room: Room;
  occupancy: RoomOccupancyEntry | undefined;
  busy: boolean;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function RoomCard({
  room,
  occupancy,
  busy,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<RoomCardProps>) {
  const timeZone = useClinicTimezone();
  const inUse = occupancy?.in_use ?? null;
  const maintenance = occupancy?.maintenance ?? null;
  const situation = situationOf();

  function situationOf() {
    if (maintenance) {
      return { text: maintenanceLabel(maintenance, timeZone), className: "text-warning-fg" };
    }
    if (inUse) return { text: inUseLabel(inUse, timeZone), className: "text-neutral-700" };

    return { text: "Nenhum atendimento agora", className: "text-neutral-500" };
  }

  return (
    <Card className="p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{room.name}</h3>
        <RoomStatusBadge occupancy={occupancy} />
      </div>
      <p className="text-body-sm text-neutral-600">
        Capacidade: {room.capacity} {room.capacity === 1 ? "pessoa" : "pessoas"}
      </p>

      <p
        title={situation.text}
        className={cn("truncate text-body-sm", situation.className)}
      >
        {situation.text}
      </p>

      <LuxMeter
        label="Ocupação hoje"
        value={occupancy?.rate ?? null}
        tone={occupancyTone(occupancy?.rate ?? null)}
        emptyLabel={occupancy ? "Fechada" : "—"}
      />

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
