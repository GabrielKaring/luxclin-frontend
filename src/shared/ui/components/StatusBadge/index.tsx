import { cn } from "@/shared/lib/utils";
import { LuxBadge } from "../../primitives/lux-badge";
import { appointmentStatusTone, type AppointmentStatus } from "./statusTones";

export { appointmentStatusTone, type AppointmentStatus, type AppointmentStatusTone } from "./statusTones";

export function statusLabel(status: AppointmentStatus): string {
  return appointmentStatusTone(status).label;
}

interface LuxStatusIconProps {
  status: AppointmentStatus;
  className?: string;
}

export function LuxStatusIcon({ status, className }: Readonly<LuxStatusIconProps>) {
  const { icon: Icon } = appointmentStatusTone(status);

  if (!Icon) {
    return (
      <span
        aria-hidden
        className={cn("inline-flex size-icon-sm shrink-0 items-center justify-center", className)}
      >
        <span className="lux-pulse size-2 rounded-full bg-brand text-brand" />
      </span>
    );
  }

  return <Icon aria-hidden className={cn("size-icon-sm shrink-0", className)} />;
}

interface LuxStatusBadgeProps {
  status: AppointmentStatus;
  onTint?: boolean;
  className?: string;
}

export function LuxStatusBadge({ status, onTint, className }: Readonly<LuxStatusBadgeProps>) {
  const tone = appointmentStatusTone(status);

  return (
    <LuxBadge
      icon={<LuxStatusIcon status={status} />}
      className={cn(
        "gap-1 whitespace-nowrap",
        onTint ? "bg-surface" : tone.fill,
        tone.text,
        className,
      )}
    >
      {tone.label}
    </LuxBadge>
  );
}
