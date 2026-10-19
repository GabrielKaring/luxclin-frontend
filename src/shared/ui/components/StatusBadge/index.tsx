import { LuxBadge, type LuxBadgeVariant } from "../../primitives/lux-badge";
import type { Appointment } from "@/shared/types/appointment";

export type AppointmentStatus = Appointment["status"];

const statusMap: Record<AppointmentStatus, { variant: LuxBadgeVariant; label: string }> = {
  scheduled:   { variant: "info",    label: "Pendente" },
  confirmed:   { variant: "success", label: "Confirmado" },
  in_progress: { variant: "primary", label: "Em andamento" },
  completed:   { variant: "neutral", label: "Concluído" },
  cancelled:   { variant: "danger",  label: "Cancelado" },
  no_show:     { variant: "warning", label: "Falta" },
};

export function statusLabel(status: AppointmentStatus): string {
  return (statusMap[status] ?? statusMap.scheduled).label;
}

interface LuxStatusBadgeProps {
  status: AppointmentStatus;
  dot?: boolean;
}

export function LuxStatusBadge({ status, dot = true }: Readonly<LuxStatusBadgeProps>) {
  const s = statusMap[status] ?? statusMap.scheduled;
  return <LuxBadge variant={s.variant} dot={dot}>{s.label}</LuxBadge>;
}
