import { LuxBadge, type LuxBadgeVariant } from "./lux-badge";

export type AppointmentStatus = "confirmed" | "pending" | "cancelled" | "done" | "inprogress";

const statusMap: Record<AppointmentStatus, { variant: LuxBadgeVariant; label: string }> = {
  confirmed:  { variant: "success", label: "Confirmado" },
  pending:    { variant: "warning", label: "Pendente" },
  cancelled:  { variant: "danger",  label: "Cancelado" },
  done:       { variant: "neutral", label: "Concluído" },
  inprogress: { variant: "primary", label: "Em andamento" },
};

interface LuxStatusBadgeProps {
  status: AppointmentStatus;
  dot?: boolean;
}

export function LuxStatusBadge({ status, dot = true }: LuxStatusBadgeProps) {
  const s = statusMap[status] ?? statusMap.pending;
  return <LuxBadge variant={s.variant} dot={dot}>{s.label}</LuxBadge>;
}
