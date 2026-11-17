"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { HttpLoadError, httpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { CONFLICT, NOT_FOUND } from "@/shared/lib/http-status";
import type {
  PaginatedPortalLinkRequests,
  PortalLinkRequest,
} from "@/shared/types/portalLinkRequest";

type PortalLinkDecision = "approve" | "reject";

const STALE_DECISION_STATUS = new Set([CONFLICT, NOT_FOUND]);

const DECISION_FAILED: Record<PortalLinkDecision, string> = {
  approve: "Não foi possível aprovar o pedido.",
  reject: "Não foi possível recusar o pedido.",
};

const DECISION_DONE: Record<PortalLinkDecision, string> = {
  approve: "Acesso ao portal liberado.",
  reject: "Pedido recusado.",
};

function decisionError(response: Response, fallback: string): Promise<HttpLoadError> {
  return httpLoadError(response, (body) => {
    if (body.code === "RESOURCE_CONFLICT") {
      return body.message?.trim() ? body.message : fallback;
    }
    return parseApiError(body, fallback);
  });
}

export function usePortalLinkRequests(enabled: boolean) {
  return useQuery<PaginatedPortalLinkRequests>({
    queryKey: ["portal-link-requests", "pending", 1],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/portal-link-requests?status=pending&page=1");
      if (!response.ok) {
        throw await httpLoadError(response, "Erro ao carregar pedidos de acesso ao portal.");
      }
      return response.json();
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
    enabled,
  });
}

function usePortalLinkDecision(decision: PortalLinkDecision) {
  const queryClient = useQueryClient();
  const showError = useMutationErrorToast();

  return useMutation<PortalLinkRequest, Error, string>({
    mutationFn: async (requestId) => {
      const response = await api(
        `/api/proxy/api/v1/portal-link-requests/${requestId}/${decision}`,
        {
          method: "POST",
        },
      );
      if (!response.ok) throw await decisionError(response, DECISION_FAILED[decision]);
      const body = (await response.json()) as { data: PortalLinkRequest };
      return body.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["portal-link-requests"] });
      if (decision === "approve") queryClient.invalidateQueries({ queryKey: ["clients"] });
      toast.success(DECISION_DONE[decision]);
    },
    onError: (error) => {
      if (error instanceof HttpLoadError && STALE_DECISION_STATUS.has(error.status)) {
        queryClient.invalidateQueries({ queryKey: ["portal-link-requests"] });
      }
      showError(error);
    },
  });
}

export function useApprovePortalLinkRequest() {
  return usePortalLinkDecision("approve");
}

export function useRejectPortalLinkRequest() {
  return usePortalLinkDecision("reject");
}
