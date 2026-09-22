import type { DashboardComparison, DashboardOccupancy } from "@/shared/types/dashboard";

export interface Delta {
  label: string;
  dir: "up" | "down";
}

export function totalDelta(comparison: DashboardComparison | null): Delta | undefined {
  if (comparison === null || comparison.delta_percent === null) return undefined;

  const percent = comparison.delta_percent;

  return {
    label: `${percent > 0 ? "+" : ""}${percent}%`,
    dir: percent < 0 ? "down" : "up",
  };
}

export function pendingDelta(
  pending: number,
  comparison: DashboardComparison | null,
): Delta | undefined {
  if (comparison === null) return undefined;

  const difference = pending - comparison.by_status.scheduled;

  if (difference === 0) return undefined;

  return {
    label: `${difference > 0 ? "+" : ""}${difference}`,
    dir: difference < 0 ? "down" : "up",
  };
}

export function occupancyValue(occupancy: DashboardOccupancy | null): string {
  if (occupancy === null || occupancy.rate === null) return "—";

  return `${occupancy.rate}%`;
}

export function occupancySub(occupancy: DashboardOccupancy | null): string | undefined {
  if (occupancy === null) return undefined;

  if (occupancy.rate === null) return "Fechada hoje";

  return `${occupancy.rooms.length} ${occupancy.rooms.length === 1 ? "sala" : "salas"}`;
}
