"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { LookupOption } from "@/shared/api/lookups";
import { HttpLoadError, isAutoRetryable } from "@/shared/lib/http-error";
import { CLIENT_SEARCH_KEY } from "@/shared/lib/queryKeys";
import { parseRetryAfterSeconds } from "@/shared/lib/throttle";
import type { PaginatedClients } from "@/shared/types/client";
import { useSearchFilter } from "./useSearchFilter";

export function useClientSearch() {
  const { search, setSearch, debouncedSearch, clearSearch } = useSearchFilter();
  const term = debouncedSearch.trim();

  const query = useQuery<LookupOption[]>({
    queryKey: [...CLIENT_SEARCH_KEY, term],
    queryFn: async () => {
      const params = new URLSearchParams({ search: term });

      const response = await api(`/api/proxy/api/v1/clients?${params}`);
      if (!response.ok) {
        throw new HttpLoadError(
          response.status,
          "Erro ao buscar pacientes.",
          parseRetryAfterSeconds(response),
        );
      }

      const body = (await response.json()) as PaginatedClients;

      return body.data.map((client) => ({ id: client.id, name: client.full_name }));
    },
    enabled: term.length > 0,
    retry: (count, error) => isAutoRetryable(error) && count < 1,
  });

  return { search, setSearch, term, clearSearch, query };
}
