"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { Transaction, Commission } from "@/shared/types/financial";

export function useTransacoes() {
  return useQuery<Transaction[]>({
    queryKey: ["transacoes"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/transactions");
      if (!response.ok) throw new Error("Erro ao carregar transações.");
      return response.json();
    },
  });
}

export function useComissoes() {
  return useQuery<Commission[]>({
    queryKey: ["comissoes"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/commissions");
      if (!response.ok) throw new Error("Erro ao carregar comissões.");
      return response.json();
    },
  });
}
