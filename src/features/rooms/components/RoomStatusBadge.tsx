"use client";

import { LuxBadge, LuxSkeleton } from "@/shared/ui";
import type { RoomOccupancyState } from "../lib/occupancy";

interface RoomStatusBadgeProps {
  state: RoomOccupancyState;
}

export function RoomStatusBadge({ state }: Readonly<RoomStatusBadgeProps>) {
  if (state.kind === "loading") return <LuxSkeleton className="h-5 w-14 rounded-pill" />;
  if (state.kind === "error" || state.entry === undefined) return null;

  const { entry } = state;

  if (entry.maintenance !== null) {
    return <LuxBadge variant="warning">Manutenção</LuxBadge>;
  }

  if (entry.in_use !== null) {
    return <LuxBadge variant="danger">Em uso</LuxBadge>;
  }

  return <LuxBadge variant="success">Livre</LuxBadge>;
}
