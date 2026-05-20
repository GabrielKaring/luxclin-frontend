"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api";
import type { Transaction, Commission } from "@/shared/types/financial";

export function useTransactions() {
  return useQuery<Transaction[]>({
    queryKey: ["transactions"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/transactions");
      if (!response.ok) throw new Error("Erro ao carregar transações.");
      return response.json();
    },
  });
}

export function useCommissions() {
  return useQuery<Commission[]>({
    queryKey: ["commissions"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/commissions");
      if (!response.ok) throw new Error("Erro ao carregar comissões.");
      return response.json();
    },
  });
}
