"use client";

import { Check } from "lucide-react";
import { Button } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";
import { canConfirmPresence } from "../lib/eligibility";

interface ConfirmPresenceButtonProps {
  appointment: Appointment;
  onConfirm?: (appointment: Appointment) => void;
  confirmingIds?: ReadonlySet<string>;
}

export function ConfirmPresenceButton({
  appointment,
  onConfirm,
  confirmingIds,
}: Readonly<ConfirmPresenceButtonProps>) {
  if (!onConfirm || !canConfirmPresence(appointment)) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`Confirmar presença de ${appointment.patient_name ?? "paciente"}`}
      title="Confirmar presença"
      disabled={confirmingIds?.has(appointment.id)}
      onClick={(event) => {
        event.stopPropagation();
        onConfirm(appointment);
      }}
      className="size-6 cursor-pointer text-accent-600 hover:bg-accent-50 hover:text-accent-800 disabled:pointer-events-auto disabled:cursor-default"
    >
      <Check />
    </Button>
  );
}
