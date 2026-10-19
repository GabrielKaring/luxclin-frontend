"use client";

import { LuxStatCard } from "@/shared/ui";
import type { RoomOccupancyToday } from "@/shared/types/room";

interface RoomsIndicatorsProps {
  occupancy: RoomOccupancyToday | undefined;
  activeEquipment: number | undefined;
  totalEquipment: number | undefined;
}

export function RoomsIndicators({
  occupancy,
  activeEquipment,
  totalEquipment,
}: Readonly<RoomsIndicatorsProps>) {
  if (occupancy === undefined) return null;

  const rooms = occupancy.rooms;
  const free = rooms.filter((room) => room.in_use === null && room.maintenance === null).length;

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <LuxStatCard
        label="Salas disponíveis"
        value={`${free} de ${rooms.length}`}
        sub="agora"
      />
      <LuxStatCard
        label="Ocupação hoje"
        value={occupancy.rate === null ? "—" : `${occupancy.rate}%`}
        sub={occupancy.rate === null ? "Fechada hoje" : "do expediente"}
      />
      <LuxStatCard
        label="Equipamentos ativos"
        value={
          activeEquipment === undefined || totalEquipment === undefined
            ? "—"
            : `${activeEquipment} de ${totalEquipment}`
        }
      />
      <LuxStatCard
        label="Manutenções previstas"
        value={occupancy.maintenance_upcoming}
        sub="próximos 30 dias"
      />
    </div>
  );
}
