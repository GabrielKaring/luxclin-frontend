"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { calendarDate } from "@/shared/lib/datetime";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { AGENDA_KEY, CLINIC_DASHBOARD_KEY } from "@/shared/lib/queryKeys";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type {
  MaintenanceWindow,
  PaginatedMaintenanceWindows,
  ScheduledMaintenanceWindow,
} from "@/shared/types/maintenance";
import { scheduledMessage } from "../lib/maintenance";
import type { MaintenanceSchema } from "../schemas";

const MAINTENANCE_KEY = "maintenance-windows";

export function useMaintenanceWindows(page = 1) {
  return useQuery<PaginatedMaintenanceWindows>({
    queryKey: [MAINTENANCE_KEY, page],
    queryFn: async () => {
      const response = await api(`/api/proxy/api/v1/maintenance-windows?page=${page}`);
      if (!response.ok) throw await httpLoadError(response, "Erro ao carregar as manutenções.");
      return response.json();
    },
    placeholderData: (previous) => previous,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}

function invalidateMaintenance(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: [MAINTENANCE_KEY] });
  queryClient.invalidateQueries({ queryKey: ["rooms", "occupancy"] });
  queryClient.invalidateQueries({ queryKey: ["equipment", "occupancy"] });
}

export function useScheduleMaintenance() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();
  const router = useRouter();
  const timeZone = useClinicTimezone();

  return useMutation({
    mutationFn: async (data: MaintenanceSchema): Promise<ScheduledMaintenanceWindow> => {
      const response = await api("/api/proxy/api/v1/maintenance-windows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, notes: data.notes || null }),
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao agendar a manutenção."));
      }
      const body = (await response.json()) as {
        data: MaintenanceWindow & Partial<Pick<ScheduledMaintenanceWindow, "flagged_for_review">>;
      };
      return { ...body.data, flagged_for_review: body.data.flagged_for_review ?? 0 };
    },
    onSuccess: (scheduled) => {
      invalidateMaintenance(queryClient);
      const flagged = scheduled.flagged_for_review;
      if (flagged === 0) {
        toast.success(scheduledMessage(flagged));
        return;
      }

      queryClient.invalidateQueries({ queryKey: [AGENDA_KEY] });
      queryClient.invalidateQueries({ queryKey: [CLINIC_DASHBOARD_KEY] });
      const date = calendarDate(scheduled.starts_at, timeZone);
      toast.success(scheduledMessage(flagged), {
        action: {
          label: "Ver na agenda",
          onClick: () => router.push(`/appointments?date=${date}`),
        },
      });
    },
    onError: showError,
  });
}

export function useCancelMaintenance() {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api(`/api/proxy/api/v1/maintenance-windows/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw await httpLoadError(response, (body) => parseApiError(body, "Erro ao cancelar a manutenção."));
      }
    },
    onSuccess: () => {
      invalidateMaintenance(queryClient);
      toast.success("Manutenção cancelada.");
    },
    onError: showError,
  });
}
