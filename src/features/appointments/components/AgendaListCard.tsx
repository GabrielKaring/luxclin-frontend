"use client";

import { LuxAppointmentCard } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { needsReview, reminderNotSent } from "@/shared/lib/appointments/eligibility";
import { formatTime } from "@/shared/lib/datetime";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { ConfirmPresenceButton } from "./ConfirmPresenceButton";

interface AgendaListCardProps {
  appointment: Appointment;
  onSelect: (appointment: Appointment) => void;
  onConfirmPresence?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
}

export function AgendaListCard({
  appointment,
  onSelect,
  onConfirmPresence,
  confirmingIds,
}: Readonly<AgendaListCardProps>) {
  const timeZone = useClinicTimezone();

  return (
    <LuxAppointmentCard
      time={formatTime(appointment.scheduled_at, timeZone)}
      duration={`${appointment.duration_minutes}min`}
      patient={appointment.patient_name ?? "Paciente"}
      service={appointment.procedure_name ?? ""}
      professional={appointment.professional_name}
      room={appointment.room_name}
      status={appointment.status}
      inReview={needsReview(appointment)}
      reminderNotSent={reminderNotSent(appointment)}
      onClick={() => onSelect(appointment)}
      action={
        <ConfirmPresenceButton
          appointment={appointment}
          onConfirm={onConfirmPresence}
          confirmingIds={confirmingIds}
        />
      }
    />
  );
}
