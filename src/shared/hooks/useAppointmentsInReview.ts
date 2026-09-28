"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import { needsReview } from "@/shared/lib/appointments/eligibility";
import { AgendaLoadError } from "@/shared/lib/appointments/errors";
import { type ApiAppointment, normalizeAppointment } from "@/shared/lib/appointments/normalize";
import { calendarDate, shiftCalendarDate, todayDate } from "@/shared/lib/datetime";
import { isAutoRetryable } from "@/shared/lib/http-error";
import { AGENDA_KEY } from "@/shared/lib/queryKeys";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";

const REVIEW_WINDOW_DAYS = 28;

export interface AppointmentsInReview {
  count: number;
  firstDate?: string;
}

export function useAppointmentsInReview(
  professionalId?: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const timeZone = useClinicTimezone();

  return useQuery<AppointmentsInReview>({
    queryKey: [AGENDA_KEY, "in-review", professionalId || "all", timeZone ?? "device"],
    enabled,
    queryFn: async () => {
      const from = todayDate(timeZone);
      const params = new URLSearchParams({ date: from, to: shiftCalendarDate(from, REVIEW_WINDOW_DAYS) });
      if (professionalId) params.set("professional_id", professionalId);

      const response = await api(`/api/proxy/api/v1/appointments?${params}`);
      if (!response.ok) {
        throw new AgendaLoadError(
          response.status,
          "Erro ao carregar os agendamentos em revisão.",
        );
      }

      const body = (await response.json()) as { data: ApiAppointment[] };
      const inReview = body.data
        .map(normalizeAppointment)
        .filter(needsReview)
        .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

      const first = inReview[0];
      return {
        count: inReview.length,
        firstDate: first && calendarDate(first.scheduled_at, timeZone),
      };
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}
