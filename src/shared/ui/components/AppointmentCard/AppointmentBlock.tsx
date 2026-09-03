import { cn } from "@/shared/lib/utils";
import { isDimmedStatus, statusBorderColors } from ".";
import { LuxReviewMarker } from "../ReviewMarker";
import type { AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentBlockProps {
  time: string;
  patient: string;
  service?: string;
  status?: AppointmentStatus;
  inReview?: boolean;
  onClick?: () => void;
  action?: React.ReactNode;
}

export function LuxAppointmentBlock({
  time,
  patient,
  service,
  status = "confirmed",
  inReview,
  onClick,
  action,
}: Readonly<LuxAppointmentBlockProps>) {
  const dimmed = isDimmedStatus(status);
  const dim = dimmed ? "opacity-60" : undefined;

  return (
    <div
      className={cn(
        "relative rounded border border-l-[3px] bg-white",
        "transition-colors hover:bg-neutral-50",
        dimmed ? "border-neutral-100" : "border-neutral-200",
        statusBorderColors[status],
      )}
    >
      <button
        type="button"
        onClick={onClick}
        className={cn("w-full p-1.5 text-left", action && "pr-7")}
      >
        <div className="flex items-center gap-1">
          <span className={cn("lux-num text-xs font-semibold", dim)}>{time}</span>
          {inReview && <LuxReviewMarker compact />}
        </div>
        <div className={cn("truncate text-xs text-neutral-800", dim)}>{patient}</div>
        {service && <div className={cn("truncate text-[11px] text-neutral-500", dim)}>{service}</div>}
      </button>
      {action && <div className="absolute right-1 top-1">{action}</div>}
    </div>
  );
}
