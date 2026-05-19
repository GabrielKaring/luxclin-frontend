"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/shared/api";
import type { Appointment } from "@/shared/types/appointment";
import type { AgendamentoSchema } from "../schemas";

export function useAgendamentos() {
  return useQuery<Appointment[]>({
    queryKey: ["appointments"],
    queryFn: async () => {
      const response = await api("/api/proxy/api/v1/appointments");
      if (!response.ok) throw new Error("Erro ao carregar agendamentos.");
      return response.json();
    },
  });
}

export function useCreateAgendamento() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: AgendamentoSchema) => {
      const response = await api("/api/proxy/api/v1/appointments", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message ?? "Erro ao criar agendamento.");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Agendamento criado com sucesso!");
    },
    onError: (error: Error) => {
      if (error.message.includes("RESOURCE_CONFLICT")) {
        toast.error("Conflito de horário detectado. Verifique sala ou equipamento.");
      } else {
        toast.error(error.message);
      }
    },
  });
}
