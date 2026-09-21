"use client";

import { useState } from "react";
import type { Appointment } from "@/shared/types/appointment";
import { useConfirmAppointment } from "./useAppointments";

export function useConfirmPresence() {
  const confirm = useConfirmAppointment();
  const [confirmingIds, setConfirmingIds] = useState<ReadonlySet<string>>(new Set());

  async function confirmPresence(appointment: Appointment) {
    setConfirmingIds((current) => new Set(current).add(appointment.id));

    try {
      await confirm.mutateAsync(appointment.id);
    } catch {
      // A mensagem de erro já é exibida pelo hook.
    } finally {
      setConfirmingIds((current) => {
        const next = new Set(current);
        next.delete(appointment.id);
        return next;
      });
    }
  }

  return { confirmingIds, confirmPresence };
}
