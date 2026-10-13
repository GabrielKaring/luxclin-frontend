"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { BILLING_SUBSCRIPTION_KEY } from "@/shared/lib/queryKeys";

export function useRefreshSubscription() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [BILLING_SUBSCRIPTION_KEY] });
    void queryClient.invalidateQueries({ queryKey: ["me"] });
    router.refresh();
  }, [queryClient, router]);
}
