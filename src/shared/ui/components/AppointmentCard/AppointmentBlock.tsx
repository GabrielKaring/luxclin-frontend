import { cn } from "@/shared/lib/utils";
import { statusBorderColors } from ".";
import type { AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentBlockProps {
  time: string;
  patient: string;
  service?: string;
  status?: AppointmentStatus;
  onClick?: () => void;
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
}: LuxAppointmentBlockProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded border border-neutral-200 border-l-[3px] bg-white p-1.5 text-left",
        "transition-colors hover:bg-neutral-50",
        status === "cancelled" && "opacity-60",
        statusBorderColors[status],
      )}
    >
      <div className="lux-num text-xs font-semibold">{time}</div>
      <div className="truncate text-xs text-neutral-800">{patient}</div>
      {service && <div className="truncate text-[11px] text-neutral-500">{service}</div>}
    </button>
  );
}
