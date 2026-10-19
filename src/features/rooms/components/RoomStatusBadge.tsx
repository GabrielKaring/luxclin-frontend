"use client";

import { LuxBadge } from "@/shared/ui";
import type { RoomOccupancyEntry } from "@/shared/types/room";

interface RoomStatusBadgeProps {
  occupancy: RoomOccupancyEntry | undefined;
}

export function RoomStatusBadge({ occupancy }: Readonly<RoomStatusBadgeProps>) {
  if (occupancy === undefined) return null;

  if (occupancy.maintenance !== null) {
    return <LuxBadge variant="warning">Manutenção</LuxBadge>;
  }

  if (occupancy.in_use !== null) {
    return <LuxBadge variant="danger">Em uso</LuxBadge>;
  }

  return <LuxBadge variant="success">Livre</LuxBadge>;
}
