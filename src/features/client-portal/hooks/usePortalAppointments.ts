"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError, type ApiErrorBody } from "@/shared/api";
import { PORTAL_APPOINTMENTS_KEY } from "@/shared/lib/queryKeys";
import type { PortalAppointment } from "@/shared/types/portalAppointment";
import { normalizePortalAppointment, type ApiPortalAppointment } from "../lib/appointments";

export type PortalAppointmentScope = "upcoming" | "past";

export type PortalAppointmentStatusFilter =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show";

export interface PortalAppointmentPage {
  appointments: PortalAppointment[];
  currentPage: number;
  lastPage: number;
  total: number;
}

interface ApiPortalAppointmentPage {
  data: {
    data: ApiPortalAppointment[];
    current_page: number;
    last_page: number;
    total: number;
  };
}

interface PortalAppointmentsOptions {
  scope?: PortalAppointmentScope;
  status?: PortalAppointmentStatusFilter;
  procedureId?: string;
  page?: number;
  perPage?: number;
}

function listUrl({ scope, status, procedureId, page, perPage }: PortalAppointmentsOptions): string {
  const params = new URLSearchParams();

  if (scope) params.set("scope", scope);
  if (status) params.set("status", status);
  if (procedureId) params.set("procedure_id", procedureId);
  if (page && page > 1) params.set("page", String(page));
  if (perPage) params.set("per_page", String(perPage));

  const query = params.toString();
  const suffix = query ? `?${query}` : "";

  return `/api/proxy/api/v1/portal/appointments${suffix}`;
}

async function fetchPage(options: PortalAppointmentsOptions): Promise<PortalAppointmentPage> {
  const response = await api(listUrl(options));

  if (!response.ok) {
    throw new Error("Não foi possível carregar seus agendamentos.");
  }

  const body = (await response.json()) as ApiPortalAppointmentPage;

  return {
    appointments: body.data.data.map(normalizePortalAppointment),
    currentPage: body.data.current_page,
    lastPage: body.data.last_page,
    total: body.data.total,
  };
}

export function usePortalAppointments(options: PortalAppointmentsOptions = {}) {
  const { scope, status, procedureId, page = 1, perPage } = options;

  return useQuery<PortalAppointmentPage>({
    queryKey: [
      PORTAL_APPOINTMENTS_KEY,
      scope ?? "all",
      status ?? "all",
      procedureId ?? "all",
      page,
      perPage ?? "default",
    ],
    queryFn: () => fetchPage(options),
  });
}

const PORTAL_PER_PAGE = 15;

const selectAppointments = (data: InfiniteData<PortalAppointmentPage, number>) => ({
  appointments: data.pages.flatMap((page) => page.appointments),
});

export function usePortalAppointmentList(
  scope: PortalAppointmentScope,
  status?: PortalAppointmentStatusFilter
) {
  return useInfiniteQuery({
    queryKey: [PORTAL_APPOINTMENTS_KEY, "list", scope, status ?? "all"],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchPage({ scope, status, page: pageParam, perPage: PORTAL_PER_PAGE }),
    getNextPageParam: (lastPage) =>
      lastPage.currentPage < lastPage.lastPage ? lastPage.currentPage + 1 : null,
    select: selectAppointments,
  });
}

const CANCEL_FALLBACK = "Não foi possível cancelar o agendamento. Tente novamente.";

const CANCEL_MESSAGES: Record<string, string> = {
  NOT_FOUND: "Este agendamento não está mais disponível.",
  FORBIDDEN: "Você não pode cancelar este agendamento.",
};

/**
 * O 422 do cancelamento é o caso em que o `code` sozinho não diz o motivo: ele
 * cobre tanto a janela de 24h (`details.starts_at`) quanto o status que não
 * aceita cancelamento (`details.status`). Só nesse código o texto vem do corpo;
 * nos demais, a mensagem é nossa.
 */
function cancelErrorMessage(body: ApiErrorBody): string {
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, CANCEL_FALLBACK);

  return CANCEL_MESSAGES[body.code ?? ""] ?? CANCEL_FALLBACK;
}

export function useCancelPortalAppointment() {
  const queryClient = useQueryClient();

  return useMutation<PortalAppointment, Error, string>({
    mutationFn: async (appointmentId: string) => {
      const response = await api(
        `/api/proxy/api/v1/portal/appointments/${appointmentId}/cancel`,
        { method: "PATCH" }
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
        throw new Error(cancelErrorMessage(body));
      }

      const body = (await response.json()) as { data: ApiPortalAppointment };

      return normalizePortalAppointment(body.data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PORTAL_APPOINTMENTS_KEY] });
      toast.success("Agendamento cancelado.");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}
