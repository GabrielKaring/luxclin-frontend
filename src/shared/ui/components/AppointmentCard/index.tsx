import Link from "next/link";
import { UserCheck, DoorOpen } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { LuxReminderMarker } from "../ReminderMarker";
import { LuxReviewMarker } from "../ReviewMarker";
import { LuxStatusBadge, appointmentStatusTone, type AppointmentStatus } from "../StatusBadge";

interface LuxAppointmentCardProps {
  time: string;
  duration: string;
  patient: string;
  service: string;
  professional?: string;
  room?: string;
  status?: AppointmentStatus;
  inReview?: boolean;
  reminderNotSent?: boolean;
  flag?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  action?: React.ReactNode;
}

export const APPOINTMENT_FRAME =
  "rounded-control transition-[color,background-color,border-color,box-shadow] duration-(--dur-base) motion-reduce:transition-none";

export function LuxAppointmentCard({
  time, duration, patient, service, professional, room,
  status = "confirmed", inReview, reminderNotSent, flag, href, onClick, action,
}: Readonly<LuxAppointmentCardProps>) {
  const tone = appointmentStatusTone(status);

  const interactive = Boolean(href) || Boolean(onClick);
  const bodyClass = cn("flex min-w-0 flex-1 gap-3 text-left", interactive && "cursor-pointer");

  const body = (
    <>
      <div className="min-w-16">
        <div className="lux-num text-body font-bold">{time}</div>
        <div className="text-xs">{duration}</div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-0.5">
          <span className={cn("text-sm font-semibold", tone.name)}>{patient}</span>
          <LuxStatusBadge status={status} onTint />
          {inReview && <LuxReviewMarker />}
          {reminderNotSent && <LuxReminderMarker />}
          {flag}
        </div>
        <div className="text-sm">{service}</div>
        <div className="flex items-center gap-3 mt-1.5 text-xs">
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

  let bodyElement = <div className={bodyClass}>{body}</div>;
  if (href) {
    bodyElement = (
      <Link href={href} className={bodyClass}>
        {body}
      </Link>
    );
  } else if (onClick) {
    bodyElement = (
      <button type="button" onClick={onClick} className={bodyClass}>
        {body}
      </button>
    );
  }

  return (
    <div
      className={cn(
        "flex gap-3 p-3 px-4",
        APPOINTMENT_FRAME,
        interactive && "hover:shadow-card",
        tone.surface,
        tone.frame,
      )}
    >
      {bodyElement}
      {action && <div className="self-start">{action}</div>}
    </div>
  );
}
