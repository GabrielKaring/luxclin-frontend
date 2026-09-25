import type { DashboardComparison, DashboardOccupancy } from "@/shared/types/dashboard";

export interface Delta {
  label: string;
  dir: "up" | "down";
}

const MINUS_SIGN = "−";

function signOf(value: number): string {
  if (value > 0) return "+";
  if (value < 0) return MINUS_SIGN;

  return "";
}

function signedLabel(value: number, unit = ""): string {
  return `${signOf(value)}${Math.abs(value)}${unit}`;
}

export function totalDelta(comparison: DashboardComparison | null): Delta | undefined {
  const percent = comparison?.delta_percent ?? null;
  if (percent === null) return undefined;

  return {
    label: signedLabel(percent, "%"),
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
    label: signedLabel(difference),
    dir: difference < 0 ? "down" : "up",
  };
}

function signedDelta(value: number | null, unit: string): Delta | undefined {
  if (value === null || value === 0) return undefined;

  return {
    label: signedLabel(value, unit),
    dir: value < 0 ? "down" : "up",
  };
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
