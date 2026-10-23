import { cn } from "@/shared/lib/utils";
import { APPOINTMENT_FRAME } from ".";
import { LuxReviewMarker } from "../ReviewMarker";
import { LuxStatusIcon, appointmentStatusTone, type AppointmentStatus } from "../StatusBadge";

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
  const tone = appointmentStatusTone(status);

  return (
    <div className={cn("relative hover:shadow-card", APPOINTMENT_FRAME, tone.surface, tone.frame)}>
      <button
        type="button"
        onClick={onClick}
        className={cn("w-full p-1.5 text-left", action && "pr-7")}
      >
        <div className="flex items-center gap-1">
          <LuxStatusIcon status={status} />
          <span className="lux-num text-xs font-semibold">{time}</span>
          <span className="sr-only">{tone.label}</span>
          {inReview && <LuxReviewMarker compact />}
        </div>
        <div className={cn("truncate text-body-sm font-semibold", tone.name)}>{patient}</div>
        {service && <div className="truncate text-xs">{service}</div>}
      </button>
      {action && <div className="absolute right-1 top-1">{action}</div>}
    </div>
  );
}
