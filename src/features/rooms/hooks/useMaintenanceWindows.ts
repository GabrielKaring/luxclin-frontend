"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { PaginatedMaintenanceWindows } from "@/shared/types/maintenance";
import type { MaintenanceSchema } from "../schemas";

const MAINTENANCE_KEY = "maintenance-windows";

export function useMaintenanceWindows(page = 1) {
  return useQuery<PaginatedMaintenanceWindows>({
    queryKey: [MAINTENANCE_KEY, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/maintenance-windows?page=${page}`);
      if (!response.ok) throw new Error("Erro ao carregar as manutenções.");
      return response.json();
    },
    placeholderData: (previous) => previous,
  });
}

function invalidateMaintenance(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: [MAINTENANCE_KEY] });
  queryClient.invalidateQueries({ queryKey: ["rooms", "occupancy"] });
}

export function useScheduleMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: MaintenanceSchema) => {
      const response = await api("/api/proxy/api/v1/maintenance-windows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, notes: data.notes || null }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao agendar a manutenção."));
      }
      return response.json();
    },
    onSuccess: () => {
      invalidateMaintenance(queryClient);
      toast.success("Manutenção agendada.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useCancelMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/maintenance-windows/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(parseApiError(error, "Erro ao cancelar a manutenção."));
      }
    },
    onSuccess: () => {
      invalidateMaintenance(queryClient);
      toast.success("Manutenção cancelada.");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
