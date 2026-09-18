import Link from "next/link";
import { UserCheck, DoorOpen } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxReviewMarker } from "../ReviewMarker";
import { LuxStatusBadge, type AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentCardProps {
  time: string;
  duration: string;
  patient: string;
  service: string;
  professional?: string;
  room?: string;
  status?: AppointmentStatus;
  inReview?: boolean;
  href?: string;
  onClick?: () => void;
  action?: React.ReactNode;
}

export const statusSwatchColors: Record<AppointmentStatus, string> = {
  scheduled:   "bg-info-border",
  confirmed:   "bg-accent-600",
  in_progress: "bg-primary-600",
  completed:   "bg-neutral-600",
  cancelled:   "bg-danger-border",
  no_show:     "bg-warning-fg",
};

export const statusBorderColors: Record<AppointmentStatus, string> = {
  scheduled:   "border-l-info-border",
  confirmed:   "border-l-accent-600",
  in_progress: "border-l-primary-600",
  completed:   "border-l-neutral-600",
  cancelled:   "border-l-danger-border",
  no_show:     "border-l-warning-fg",
};

/**
 * Agendamento que não vai acontecer: o conteúdo é atenuado, mas o marcador de status
 * fica legível — é ele que ainda identifica o agendamento na varredura visual.
 */
export function isDimmedStatus(status: AppointmentStatus): boolean {
  return status === "cancelled" || status === "no_show";
}

export function LuxAppointmentCard({
  time, duration, patient, service, professional, room,
  status = "confirmed", inReview, href, onClick, action,
}: Readonly<LuxAppointmentCardProps>) {
  // Aplicado por elemento, e não no container: opacidade em ancestral multiplica na
  // subárvore e levaria o selo de status junto.
  const dim = isDimmedStatus(status) ? "opacity-60" : undefined;

  const interactive = Boolean(href) || Boolean(onClick);
  const bodyClass = cn("flex min-w-0 flex-1 gap-3 text-left", interactive && "cursor-pointer");

  const body = (
    <>
      <div className={cn("min-w-16", dim)}>
        <div className="lux-num text-body font-bold">{time}</div>
        <div className="text-caption">{duration}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={cn("text-sm font-semibold", dim)}>{patient}</span>
          <LuxStatusBadge status={status} dot={false} />
          {inReview && <LuxReviewMarker />}
        </div>
        <div className={cn("text-sm text-neutral-600", dim)}>{service}</div>
        <div className={cn("flex items-center gap-3 mt-1.5 text-xs text-neutral-600", dim)}>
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
    </>
  );

  return (
    <div
      className={cn(
        "flex gap-3 rounded-md border border-l-[3px] bg-white p-3 px-4",
        "transition-colors",
        interactive && "hover:bg-neutral-50",
        dim ? "border-neutral-100" : "border-neutral-200",
        statusBorderColors[status],
      )}
    >
      {href ? (
        <Link href={href} className={bodyClass}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={bodyClass}>
          {body}
        </button>
      ) : (
        <div className={bodyClass}>{body}</div>
      )}
      {action && <div className="self-start">{action}</div>}
    </div>
  );
}
