import { UserCheck, DoorOpen } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxStatusBadge, type AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentCardProps {
  time: string;
  duration: string;
  patient: string;
  service: string;
  professional?: string;
  room?: string;
  status?: AppointmentStatus;
  onClick?: () => void;
  action?: React.ReactNode;
}

export const statusBorderColors: Record<AppointmentStatus, string> = {
  scheduled:   "border-l-info-border",
  confirmed:   "border-l-accent-600",
  in_progress: "border-l-primary-600",
  completed:   "border-l-neutral-400",
  cancelled:   "border-l-danger-border",
  no_show:     "border-l-warning-border",
};

export function LuxAppointmentCard({
  time, duration, patient, service, professional, room,
  status = "confirmed", onClick, action,
}: LuxAppointmentCardProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "flex gap-3 rounded-md border border-neutral-200 border-l-[3px] bg-white p-3 px-4",
        "transition-colors hover:bg-neutral-50",
        statusBorderColors[status],
        onClick && "cursor-pointer",
      )}
    >
      <div className="min-w-16">
        <div className="lux-num text-[15px] font-bold">{time}</div>
        <div className="text-caption">{duration}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-h2 text-sm">{patient}</span>
          <LuxStatusBadge status={status} dot={false} />
        </div>
        <div className="text-sm text-neutral-600">{service}</div>
        <div className="flex items-center gap-3 mt-1.5 text-xs text-neutral-400">
          {professional && (
            <span className="flex items-center gap-1">
              <UserCheck className="size-3" />{professional}
            </span>
          )}
          {room && (
            <span className="flex items-center gap-1">
              <DoorOpen className="size-3" />{room}
            </span>
          )}
        </div>
      </div>
      {action && <div className="self-start">{action}</div>}
    </div>
  );
}
