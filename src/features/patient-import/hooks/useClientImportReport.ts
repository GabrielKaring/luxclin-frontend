"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { navigateToExternal } from "@/shared/lib/navigation";
import { fetchClientImport, retryClientImport } from "./useClientImport";

async function openReport(queryClient: QueryClient, id: string): Promise<void> {
  const fresh = await queryClient.fetchQuery({
    queryKey: ["client-imports", id],
    queryFn: () => fetchClientImport(id),
    staleTime: 0,
    retry: retryClientImport,
  });

  if (!fresh.report_url) {
    throw new Error("O relatório das linhas recusadas não está mais disponível.");
  }

  navigateToExternal(fresh.report_url);
}

export function useClientImportReport() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: (id) => openReport(queryClient, id),
  });
}
