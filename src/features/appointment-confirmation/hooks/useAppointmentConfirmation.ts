"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
  fetchConfirmation,
  submitConfirmation,
  type AppointmentConfirmation,
  type ConfirmationResult,
} from "../lib/confirmation";

export function useAppointmentConfirmation(token: string) {
  return useQuery<AppointmentConfirmation, Error>({
    queryKey: ["appointment-confirmation", token],
    queryFn: () => fetchConfirmation(token),
    enabled: token !== "",
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useConfirmAppointmentPresence() {
  return useMutation<ConfirmationResult, Error, string>({
    mutationFn: submitConfirmation,
  });
}
