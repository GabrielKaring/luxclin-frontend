import type { LuxBadgeVariant } from "@/shared/ui";
import type { MaintenanceWindow } from "@/shared/types/maintenance";

type MaintenancePhase = "scheduled" | "ongoing" | "finished";

export function maintenancePhase(item: MaintenanceWindow, now = Date.now()): MaintenancePhase {
  if (Date.parse(item.ends_at) <= now) return "finished";
  if (Date.parse(item.starts_at) <= now) return "ongoing";

  return "scheduled";
}

export function scheduledMessage(flagged: number): string {
  if (flagged === 0) return "Manutenção agendada.";

  return flagged === 1
    ? "Manutenção agendada. 1 agendamento foi marcado para revisão."
    : `Manutenção agendada. ${flagged} agendamentos foram marcados para revisão.`;
}

export const PHASE_BADGE: Record<MaintenancePhase, { label: string; variant: LuxBadgeVariant }> = {
  scheduled: { label: "Agendada", variant: "info" },
  ongoing: { label: "Em andamento", variant: "warning" },
  finished: { label: "Encerrada", variant: "neutral" },
};
