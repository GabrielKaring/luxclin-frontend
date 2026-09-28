import { type Delta, deltaOf } from "@/shared/lib/delta";
import type { DashboardComparison, DashboardOccupancy } from "@/shared/types/dashboard";

export function totalDelta(comparison: DashboardComparison | null): Delta | undefined {
  return percentDelta(comparison?.delta_percent);
}

export function pendingDelta(
  pending: number,
  comparison: DashboardComparison | null,
): Delta | undefined {
  if (comparison === null) return undefined;

  return signedDelta(pending - comparison.by_status.scheduled, "");
}

function signedDelta(value: number | null, unit: string): Delta | undefined {
  if (value === null) return undefined;

  return deltaOf(value, `${Math.abs(value)}${unit}`);
}

export function percentDelta(percent: number | null | undefined): Delta | undefined {
  return signedDelta(percent ?? null, "%");
}

export function pointsDelta(points: number | null | undefined): Delta | undefined {
  return signedDelta(points ?? null, " pt");
}

export function occupancyValue(occupancy: DashboardOccupancy | null): string {
  const rate = occupancy?.rate ?? null;

  return rate === null ? "—" : `${rate}%`;
}

export function occupancySub(occupancy: DashboardOccupancy | null): string | undefined {
  if (occupancy === null) return undefined;

  if (occupancy.rate === null) return "Fechada hoje";

  return `${occupancy.rooms.length} ${occupancy.rooms.length === 1 ? "sala" : "salas"}`;
}
