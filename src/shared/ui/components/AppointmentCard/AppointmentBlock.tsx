import { cn } from "@/shared/lib/utils";
import { APPOINTMENT_FRAME } from ".";
import { LuxReminderMarker } from "../ReminderMarker";
import { LuxReviewMarker } from "../ReviewMarker";
import { LuxStatusIcon, appointmentStatusTone, type AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentBlockProps {
  time: string;
  patient: string;
  service?: string;
  status?: AppointmentStatus;
  inReview?: boolean;
  reminderNotSent?: boolean;
  density?: "compact" | "short" | "full";
  onClick?: () => void;
  action?: React.ReactNode;
}

export function LuxAppointmentBlock({
  time,
  patient,
  service,
  status = "confirmed",
  inReview,
  reminderNotSent,
  density = "full",
  onClick,
  action,
}: Readonly<LuxAppointmentBlockProps>) {
  const tone = appointmentStatusTone(status);
  const compact = density === "compact";
  const full = density === "full";
  const label = [
    time,
    tone.label,
    inReview && "Em revisão",
    reminderNotSent && "Lembrete não enviado",
    service ? `${patient},` : patient,
    service,
  ]
    .filter(Boolean)
    .join(" ");
  const nameClass = cn("min-w-0 truncate text-body-sm font-semibold", tone.name);

  return (
    <div
      className={cn(
        "relative h-full overflow-hidden hover:shadow-card",
        APPOINTMENT_FRAME,
        tone.surface,
        tone.frame,
      )}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={full ? undefined : [time, patient, service].filter(Boolean).join(" · ")}
        className={cn(
          "flex h-full w-full flex-col rounded-control text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink",
          compact ? "px-1.5 py-1" : "p-1.5",
          action && "pr-7",
        )}
      >
        <div className="flex min-w-0 items-center gap-1">
          <LuxStatusIcon status={status} />
          <span className="lux-num shrink-0 text-xs font-semibold">{time}</span>
          {inReview && <LuxReviewMarker compact />}
          {reminderNotSent && <LuxReminderMarker compact />}
          {compact && <span className={nameClass}>{patient}</span>}
        </div>
        {!compact && <div className={nameClass}>{patient}</div>}
        {full && service && <div className="truncate text-xs">{service}</div>}
      </button>
      {action && <div className="absolute right-1 top-1">{action}</div>}
    </div>
  );
}
