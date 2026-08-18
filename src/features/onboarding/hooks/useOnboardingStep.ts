"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { api, parseApiError } from "@/shared/api";
import { OnboardingStepError } from "../lib/stepErrors";

function isStepConflict(body: unknown): boolean {
  return (
    typeof body === "object" &&
    body !== null &&
    (body as { conflict?: unknown }).conflict === "onboarding_step"
  );
}

export function useOnboardingStep<TPayload>(path: string) {
  const router = useRouter();
  const [advancing, startTransition] = useTransition();

  const mutation = useMutation<void, OnboardingStepError, TPayload>({
    mutationFn: async (payload) => {
      const response = await api(`/api/proxy/api/v1/onboarding/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch((cause: unknown) => {
        const offline = cause instanceof TypeError;

        throw new OnboardingStepError(
          offline || !(cause instanceof Error)
            ? "Não foi possível falar com o servidor. Verifique a conexão."
            : cause.message,
          null,
        );
      });

      if (response.ok) return;

      const body = await response.json().catch(() => ({}));

      if (response.status === 409 && isStepConflict(body)) return;

      throw new OnboardingStepError(
        parseApiError(body, "Não foi possível salvar. Tente de novo."),
        body,
      );
    },
    onSuccess: () => startTransition(() => router.refresh()),
  });

  return {
    save: mutation.mutate,
    isSaving: mutation.isPending || advancing,
  };
}
