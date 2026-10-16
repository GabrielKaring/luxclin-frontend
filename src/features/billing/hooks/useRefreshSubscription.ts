"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

export function useRefreshSubscription() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["billing-subscription"] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    router.refresh();
  }, [queryClient, router]);
}
