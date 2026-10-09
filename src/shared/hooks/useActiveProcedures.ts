"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { LookupOption } from "@/shared/api/lookups";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import type { PaginatedProcedures } from "@/shared/types/procedure";

async function fetchActivePage(page: number): Promise<PaginatedProcedures> {
  const params = new URLSearchParams({ active: "true", page: String(page) });
  const response = await api(`/api/proxy/api/v1/procedures?${params}`);
  if (!response.ok) throw new HttpLoadError(response.status, "Erro ao carregar procedimentos.");
  return response.json();
}

export function useActiveProcedures() {
  return useQuery<LookupOption[]>({
    queryKey: ["procedures", "active"],
    queryFn: async () => {
      const first = await fetchActivePage(1);
      const rest = await Promise.all(
        Array.from({ length: Math.max(first.meta.last_page - 1, 0) }, (_, index) =>
          fetchActivePage(index + 2),
        ),
      );

      return [first, ...rest]
        .flatMap((page) => page.data)
        .map((procedure) => ({ id: procedure.id, name: procedure.name }));
    },
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });
}
