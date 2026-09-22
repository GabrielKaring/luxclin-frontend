import type { LuxBadgeVariant } from "@/shared/ui";
import type { MaintenanceWindow } from "@/shared/types/maintenance";

type MaintenancePhase = "scheduled" | "ongoing" | "finished";

export function maintenancePhase(item: MaintenanceWindow, now = Date.now()): MaintenancePhase {
  if (Date.parse(item.ends_at) <= now) return "finished";
  if (Date.parse(item.starts_at) <= now) return "ongoing";

  return "scheduled";
}

export const PHASE_BADGE: Record<MaintenancePhase, { label: string; variant: LuxBadgeVariant }> = {
  scheduled: { label: "Agendada", variant: "info" },
  ongoing: { label: "Em andamento", variant: "warning" },
  finished: { label: "Encerrada", variant: "neutral" },
};
