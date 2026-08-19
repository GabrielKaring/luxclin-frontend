"use client";

import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { usePortalAppointments } from "./usePortalAppointments";
import { isStanding } from "../lib/appointments";

export interface ProcedureHistory {
  alreadyBooked?: PortalAppointment;
  lastCompleted?: PortalAppointment;
}

export function useProcedureHistory(procedureId: string): ProcedureHistory {
  const upcoming = usePortalAppointments({ scope: "upcoming", procedureId });

  const past = usePortalAppointments({
    scope: "past",
    status: "completed",
    procedureId,
    perPage: 1,
  });

  return {
    alreadyBooked: upcoming.data?.appointments.find(isStanding),
    lastCompleted: past.data?.appointments[0],
  };
}
