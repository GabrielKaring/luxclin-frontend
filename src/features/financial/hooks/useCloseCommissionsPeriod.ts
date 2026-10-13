"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, parseApiError } from "@/shared/api";
import type { ApiErrorBody } from "@/shared/api";
import { useActionErrorToast } from "@/shared/hooks/useActionErrorToast";
import { errorCode, HttpLoadError } from "@/shared/lib/http-error";
import { COMMISSIONS_KEY, FINANCIAL_SUMMARY_KEY } from "@/shared/lib/queryKeys";
import { formatCurrency } from "@/shared/lib/utils";
import type { CommissionsClosed } from "@/shared/types/financial";
import { type ApiCommissionsClosed, normalizeClosed } from "@/shared/lib/financial/normalize";

const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Você não tem permissão para fechar o período.",
};

const FALLBACK = "Não foi possível fechar o período. Tente novamente.";

function closeErrorMessage(body: ApiErrorBody): string {
  if (body.code === "VALIDATION_ERROR") return parseApiError(body, FALLBACK);

  return MESSAGES[body.code ?? ""] ?? FALLBACK;
}

function plural(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function closedToast(result?: CommissionsClosed): string {
  if (!result) return "Período fechado.";

  const commissions = plural(result.total_commissions, "comissão", "comissões");
  const professionals = plural(result.professionals_count, "profissional", "profissionais");

  return `Período fechado: ${formatCurrency(result.total_amount)} em ${commissions} de ${professionals}.`;
}

export function useCloseCommissionsPeriod() {
  const queryClient = useQueryClient();
  const showError = useActionErrorToast();

  return useMutation<CommissionsClosed | undefined, Error, string>({
    mutationFn: async (period: string) => {
      const response = await api("/api/proxy/api/v1/commissions/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
        throw new HttpLoadError(response.status, closeErrorMessage(body), undefined, body.code);
      }

      const body = (await response.json()) as { data: ApiCommissionsClosed };

      return normalizeClosed(body.data);
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: [COMMISSIONS_KEY] });
      queryClient.invalidateQueries({ queryKey: [FINANCIAL_SUMMARY_KEY] });
      toast.success(closedToast(result));
    },
    onError: (error: Error) => showError(errorCode(error), error.message),
  });
}
