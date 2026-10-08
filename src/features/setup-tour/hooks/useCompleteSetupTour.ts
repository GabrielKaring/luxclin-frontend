"use client";

import { useMutation } from "@tanstack/react-query";
import { api } from "@/shared/api";

export function useCompleteSetupTour() {
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      const response = await api("/api/proxy/api/v1/me/setup-tour/complete", { method: "POST" });
      if (!response.ok) {
        throw new Error("Não foi possível registrar a conclusão do tour.");
      }
    },
  });
}
