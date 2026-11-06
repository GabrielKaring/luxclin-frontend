"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import { AGENDA_KEY, CLIENT_APPOINTMENTS_KEY, CLIENT_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import { throwAppointmentError } from "@/shared/lib/appointments/errors";
import { useMutationErrorToast } from "./useMutationErrorToast";

interface CheckInOptions {
  onError?: (error: Error) => void;
}

export function useCheckInAppointment({ onError }: Readonly<CheckInOptions> = {}) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/appointments/${id}/check-in`, {
        method: "PATCH",
      });
      if (!response.ok) return throwAppointmentError(response);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_APPOINTMENTS_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLIENT_SUMMARY_KEY] });
      toast.success("Atendimento iniciado.");
    },
    onError: onError ?? showError,
  });
}
