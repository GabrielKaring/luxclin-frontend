import { cn } from "@/shared/lib/utils";
import { isDimmedStatus, statusBorderColors } from ".";
import type { AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentBlockProps {
  time: string;
  patient: string;
  service?: string;
  status?: AppointmentStatus;
  onClick?: () => void;
  action?: React.ReactNode;
}

/**
 * Variação compacta e vertical do LuxAppointmentCard, dimensionada para
 * caber em células estreitas de grade (ex.: colunas por profissional).
 * Compartilha o mapa de cores de status com o LuxAppointmentCard.
 */
export function LuxAppointmentBlock({
  time,
  patient,
  service,
  status = "confirmed",
  onClick,
  action,
}: Readonly<LuxAppointmentBlockProps>) {
  const dimmed = isDimmedStatus(status);

  return (
    <div
      className={cn(
        "relative rounded border border-l-[3px] bg-white",
        "transition-colors hover:bg-neutral-50",
        dimmed && "[&>button]:opacity-60",
        dimmed ? "border-neutral-100" : "border-neutral-200",
        statusBorderColors[status],
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn("w-full p-1.5 text-left", action && "pr-7")}
      >
        <div className="lux-num text-xs font-semibold">{time}</div>
        <div className="truncate text-xs text-neutral-800">{patient}</div>
        {service && <div className="truncate text-[11px] text-neutral-500">{service}</div>}
      </button>
      {action && <div className="absolute right-1 top-1">{action}</div>}
    </div>
  );
}
